export type ImportKind = "characters" | "locations" | "events";

export interface ImportedCharacterRow {
  name: string;
  title: string;
  status: string;
  birth_year: number | null;
  death_year: number | null;
  vow_forbids: string | null;
  bio: string;
  traits: string[];
  is_published: false;
}

export interface ImportedLocationRow {
  name: string;
  region: string;
  status: string;
  founded_year: number | null;
  destroyed_year: number | null;
  description: string;
  is_published: false;
}

export interface ImportedEventRow {
  title: string;
  year: number;
  category: string;
  summary: string;
  is_flashback: false;
  is_published: false;
}

export type ImportedWorldRow =
  | ImportedCharacterRow
  | ImportedLocationRow
  | ImportedEventRow;

/**
 * RFC 4180-compliant CSV line parser supporting quoted fields containing commas,
 * escaped double quotes (""), and leading/trailing whitespace outside quotes.
 */
export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      if (current.trim().length === 0) {
        current = "";
        inQuotes = true;
      } else {
        current += ch;
      }
    } else if (ch === ",") {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }

  fields.push(current.trim());
  return fields;
}

function normalizeHeader(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function parseOptionalInt(value?: string): number | null {
  if (!value) return null;
  const cleaned = value.trim().replace(/^year\s+/i, "");
  if (!cleaned) return null;
  const n = Number.parseInt(cleaned, 10);
  return Number.isNaN(n) ? null : n;
}

/**
 * Parse pasted CSV (with headers) or Markdown bullet lists into LoreKeeper draft records.
 */
export function parseWorldImport(
  kind: ImportKind,
  raw: string
): ImportedWorldRow[] {
  const normalized = raw.replace(/^\uFEFF/, "");
  const lines = normalized
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  // Markdown bullet mode: every non-empty line starts with "- " or "* "
  if (lines.every((l) => /^[-*]\s+/.test(l))) {
    return lines.map((line) => {
      const clean = line.replace(/^[-*]\s+/, "").trim();
      const dashParts = clean.split(/\s+[—–-]\s+/);
      const head = dashParts[0] ?? clean;
      const rest = dashParts.slice(1).join(" — ");
      const name = head.replace(/\(.*?\)/g, "").trim();

      const bornMatch = clean.match(/\bborn\s+(\d{1,4})\b/i);
      const diedMatch = clean.match(/\bdied\s+(\d{1,4})\b/i);
      const foundedMatch = clean.match(/\bfounded\s+(\d{1,4})\b/i);
      const destroyedMatch = clean.match(/\b(?:destroyed|razed|fallen|ruined)\s+(\d{1,4})\b/i);
      const yearMatch = clean.match(/\byear\s+(\d{1,4})\b/i);
      const vowMatch = clean.match(/\bforbids?\s+#?([a-z0-9_-]+)\b/i);

      if (kind === "characters") {
        const deathYear = diedMatch ? Number(diedMatch[1]) : null;
        return {
          name: name || "Unnamed Character",
          title: "Imported Character",
          status: deathYear !== null ? "Deceased" : "Alive",
          birth_year: bornMatch ? Number(bornMatch[1]) : null,
          death_year: deathYear,
          vow_forbids: vowMatch ? vowMatch[1].toLowerCase() : null,
          bio: rest.trim() || clean,
          traits: [],
          is_published: false,
        };
      }

      if (kind === "locations") {
        const destroyedYear = destroyedMatch
          ? Number(destroyedMatch[1])
          : diedMatch
            ? Number(diedMatch[1])
            : null;
        return {
          name: name || "Unnamed Location",
          region: "Imported Region",
          status: destroyedYear !== null ? "Ruined" : "Active",
          founded_year: foundedMatch ? Number(foundedMatch[1]) : null,
          destroyed_year: destroyedYear,
          description: rest.trim() || clean,
          is_published: false,
        };
      }

      return {
        title: name || "Imported Event",
        year: yearMatch ? Number(yearMatch[1]) : 400,
        category: "Historical",
        summary: rest.trim() || clean,
        is_flashback: false,
        is_published: false,
      };
    });
  }

  // CSV mode: first non-empty line is header
  const headers = parseCsvLine(lines[0]).map(normalizeHeader);
  const rows: ImportedWorldRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (cols.every((c) => c === "")) continue;

    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) rec[h] = cols[idx] ?? "";
    });

    if (kind === "characters") {
      const name = rec.name || rec.character || rec.character_name;
      if (!name) continue;
      const death = parseOptionalInt(rec.death_year || rec.died);
      const vowRaw = (rec.vow_forbids || rec.vow || "").trim().toLowerCase();
      rows.push({
        name,
        title: rec.title || rec.role || "Imported Character",
        status: rec.status || (death !== null ? "Deceased" : "Alive"),
        birth_year: parseOptionalInt(rec.birth_year || rec.born),
        death_year: death,
        vow_forbids: vowRaw || null,
        bio: rec.bio || rec.notes || "",
        traits: [],
        is_published: false,
      });
    } else if (kind === "locations") {
      const name = rec.name || rec.location || rec.location_name;
      if (!name) continue;
      const destroyed = parseOptionalInt(rec.destroyed_year || rec.razed_year);
      rows.push({
        name,
        region: rec.region || "Frontier",
        status: rec.status || (destroyed !== null ? "Ruined" : "Active"),
        founded_year: parseOptionalInt(rec.founded_year || rec.built_year),
        destroyed_year: destroyed,
        description: rec.description || rec.notes || "",
        is_published: false,
      });
    } else if (kind === "events") {
      const title = rec.title || rec.event || rec.name;
      if (!title) continue;
      rows.push({
        title,
        year: parseOptionalInt(rec.year) ?? 400,
        category: rec.category || "Historical",
        summary: rec.summary || rec.description || title,
        is_flashback: false,
        is_published: false,
      });
    }
  }

  return rows;
}
