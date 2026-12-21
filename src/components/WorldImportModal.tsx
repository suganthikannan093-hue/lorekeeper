"use client";

import { useState } from "react";
import { FileSpreadsheet, Loader2, Upload, X } from "lucide-react";
import { getBrowserBackend } from "@/lib/amplify";

type ImportKind = "characters" | "locations" | "events";

interface WorldImportModalProps {
  worldId: string;
  open: boolean;
  onClose: () => void;
  onImported: () => Promise<void>;
}

const SAMPLE_BY_KIND: Record<ImportKind, string> = {
  characters: `name,title,birth_year,death_year,vow_forbids
Captain Elara Vance,Vanguard Commander,370,402,
Brother Sorin,Archivist,365,,combat`,
  locations: `name,region,status,founded_year,destroyed_year
Redwatch Keep,Northern Ridge,Ruined,240,402
Glasshaven Port,West Coast,Active,310,`,
  events: `title,year,category,summary
Treaty of Glasshaven,395,Diplomatic,Northern lords ratify the coastal trade accord.
Fall of Redwatch Keep,402,Battle,Siege engines breach the outer wall at dusk.`,
};

function parseCsvOrMarkdown(kind: ImportKind, raw: string): Record<string, unknown>[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  // Markdown bullet mode: lines starting with "- " or "* "
  if (lines.every((l) => /^[-*]\s+/.test(l))) {
    return lines.map((line) => {
      const clean = line.replace(/^[-*]\s+/, "").trim();
      const [head, rest] = clean.split(/\s+[—–-]\s+/);
      const name = (head ?? clean).replace(/\(.*?\)/g, "").trim();
      const bornMatch = clean.match(/born\s+(\d{1,4})/i);
      const diedMatch = clean.match(/died\s+(\d{1,4})/i);
      const yearMatch = clean.match(/year\s+(\d{1,4})/i);

      if (kind === "characters") {
        return {
          name: name || "Unnamed Character",
          title: "Imported Character",
          status: diedMatch ? "Deceased" : "Alive",
          birth_year: bornMatch ? Number(bornMatch[1]) : null,
          death_year: diedMatch ? Number(diedMatch[1]) : null,
          bio: rest?.trim() || clean,
          traits: [],
          is_published: false,
        };
      }
      if (kind === "locations") {
        return {
          name: name || "Unnamed Location",
          region: "Imported Region",
          status: diedMatch ? "Ruined" : "Active",
          destroyed_year: diedMatch ? Number(diedMatch[1]) : null,
          description: rest?.trim() || clean,
          is_published: false,
        };
      }
      return {
        title: name || "Imported Event",
        year: yearMatch ? Number(yearMatch[1]) : 400,
        category: "Historical",
        summary: rest?.trim() || clean,
        is_flashback: false,
        is_published: false,
      };
    });
  }

  // CSV mode (first line header)
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const rows: Record<string, unknown>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map((c) => c.trim());
    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rec[h] = cols[idx] ?? "";
    });

    const num = (v?: string) => {
      if (!v) return null;
      const n = Number.parseInt(v, 10);
      return Number.isNaN(n) ? null : n;
    };

    if (kind === "characters" && rec.name) {
      const death = num(rec.death_year);
      rows.push({
        name: rec.name,
        title: rec.title || "Imported Character",
        status: death ? "Deceased" : "Alive",
        birth_year: num(rec.birth_year),
        death_year: death,
        vow_forbids: rec.vow_forbids || null,
        bio: rec.bio || "",
        traits: [],
        is_published: false,
      });
    } else if (kind === "locations" && rec.name) {
      const destroyed = num(rec.destroyed_year);
      rows.push({
        name: rec.name,
        region: rec.region || "Frontier",
        status: rec.status || (destroyed ? "Ruined" : "Active"),
        founded_year: num(rec.founded_year),
        destroyed_year: destroyed,
        description: rec.description || "",
        is_published: false,
      });
    } else if (kind === "events" && rec.title) {
      rows.push({
        title: rec.title,
        year: num(rec.year) ?? 400,
        category: rec.category || "Historical",
        summary: rec.summary || rec.title,
        is_flashback: false,
        is_published: false,
      });
    }
  }
  return rows;
}

export function WorldImportModal({
  worldId,
  open,
  onClose,
  onImported,
}: WorldImportModalProps) {
  const [kind, setKind] = useState<ImportKind>("characters");
  const [rawText, setRawText] = useState(SAMPLE_BY_KIND.characters);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const parsedRows = parseCsvOrMarkdown(kind, rawText);

  async function handleImport() {
    if (parsedRows.length === 0) {
      setError("No valid rows detected. Check your CSV header or Markdown bullets.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const backend = getBrowserBackend();
      const payload = parsedRows.map((row) => ({
        ...row,
        world_id: worldId,
      }));
      const { error: insertErr } = await backend.from(kind).insert(payload);
      if (insertErr) {
        throw new Error(insertErr.message);
      }
      await onImported();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? `Import failed: ${err.message}`
          : "Import failed. Please check your columns and try again."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-[#0d1016] p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-amber-400" />
            <h2 className="font-serif text-xl font-semibold text-zinc-100">
              Import World Bible (CSV or Markdown)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-xs text-zinc-400">
          Bring existing notes from spreadsheets, Obsidian, or Campfire without
          re-typing forms. Paste CSV (with headers) or Markdown bullets (e.g.{" "}
          <code className="text-amber-300">
            - Captain Elara (Born 370, Died 402) — Vanguard Commander
          </code>
          ).
        </p>

        <div className="flex gap-2">
          {(["characters", "locations", "events"] as ImportKind[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setKind(k);
                setRawText(SAMPLE_BY_KIND[k]);
                setError(null);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition cursor-pointer ${
                kind === k
                  ? "bg-amber-500 text-zinc-950"
                  : "border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              {k}
            </button>
          ))}
        </div>

        <textarea
          rows={7}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 font-mono text-xs text-zinc-100 focus:border-amber-500/60 focus:outline-none"
        />

        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>
            Ready to import{" "}
            <strong className="text-amber-300">{parsedRows.length}</strong>{" "}
            {kind} row{parsedRows.length === 1 ? "" : "s"} as private drafts.
          </span>
          {error && <span className="text-red-400">{error}</span>}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs text-zinc-300 hover:bg-zinc-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={saving || parsedRows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            Import {parsedRows.length} Row{parsedRows.length === 1 ? "" : "s"}
          </button>
        </div>
      </div>
    </div>
  );
}
