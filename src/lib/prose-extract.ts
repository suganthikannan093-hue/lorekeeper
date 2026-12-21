import type { Character, Location, LoreEvent } from "./types";

export type ProseSpanKind = "year" | "character" | "location" | "tag" | "flashback";

export interface ProseHighlightSpan {
  start: number;
  end: number;
  text: string;
  kind: ProseSpanKind;
  label: string;
}

export interface DeterministicExtractedScene {
  title: string;
  year: number;
  category: "Battle" | "Diplomatic" | "Political" | "Cultural" | "Industrial" | "Historical";
  location_id: string | null;
  location_name: string | null;
  event_tags: string[];
  is_flashback: boolean;
  participants: Array<{
    character_id: string;
    character_name: string;
    role: string;
  }>;
  spans: ProseHighlightSpan[];
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");
}

const TAG_PATTERNS: Array<{ tag: string; regex: RegExp }> = [
  {
    tag: "artillery",
    regex: /\b(artillery|cannon|cannons|bombard|shelling|mortar|howitzer)\b/gi,
  },
  {
    tag: "siege",
    regex: /\b(siege|besiege|barricade|storm the walls)\b/gi,
  },
  {
    tag: "combat",
    regex: /\b(battle|combat|skirmish|ambush|vanguard|strike|sword|blades|attack)\b/gi,
  },
  {
    tag: "diplomacy",
    regex: /\b(treaty|pact|banquet|accord|truce|diplomatic|envoy|negotiate)\b/gi,
  },
  {
    tag: "espionage",
    regex: /\b(spy|espionage|smuggle|secret channel|assassin)\b/gi,
  },
];

export function extractTagsFromProse(prose: string): string[] {
  const tags: string[] = [];
  for (const { tag, regex } of TAG_PATTERNS) {
    regex.lastIndex = 0;
    if (regex.test(prose)) {
      tags.push(tag);
    }
  }
  return Array.from(new Set(tags));
}

function resolveNonOverlappingSpans(raw: ProseHighlightSpan[]): ProseHighlightSpan[] {
  const priority: Record<ProseSpanKind, number> = {
    character: 5,
    location: 4,
    year: 3,
    tag: 2,
    flashback: 1,
  };
  const sorted = [...raw].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    const lenDiff = b.end - b.start - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    return priority[b.kind] - priority[a.kind];
  });

  const out: ProseHighlightSpan[] = [];
  let cursor = 0;
  for (const span of sorted) {
    if (span.start < cursor) continue;
    out.push(span);
    cursor = span.end;
  }
  return out;
}

export function extractSceneFromProse(
  prose: string,
  context: {
    era_label: string;
    locations: Pick<Location, "id" | "name">[];
    characters: Pick<Character, "id" | "name">[];
    events: Pick<LoreEvent, "year">[];
  }
): DeterministicExtractedScene {
  const spans: ProseHighlightSpan[] = [];
  const latestYear =
    context.events.reduce((max, ev) => Math.max(max, ev.year), 400) || 400;

  // 1. Extract year
  const eraEscaped = escapeRegExp(context.era_label || "Year");
  const yearRegexes = [
    new RegExp(`(?:year|${eraEscaped}|yr)\\s+(\\d{1,4})`, "i"),
    /\bin\s+(\d{3,4})\b/i,
    /\b(\d{3,4})\b/,
  ];

  let year = latestYear + 1;
  for (const rx of yearRegexes) {
    const m = rx.exec(prose);
    if (m && typeof m.index === "number") {
      year = Math.max(1, Math.min(9999, Number.parseInt(m[1], 10)));
      spans.push({
        start: m.index,
        end: m.index + m[0].length,
        text: m[0],
        kind: "year",
        label: `${context.era_label} ${year}`,
      });
      break;
    }
  }

  // 2. Match location
  let matchedLocation: Pick<Location, "id" | "name"> | null = null;
  for (const loc of context.locations) {
    const hashSlug = loc.name.toLowerCase().replace(/\s+/g, "");
    const candidates: RegExp[] = [
      new RegExp(`#${escapeRegExp(hashSlug)}\b`, "i"),
      new RegExp(`\\b${escapeRegExp(loc.name)}\\b`, "i"),
    ];
    const tokens = loc.name
      .split(/\s+/)
      .filter(
        (t) =>
          t.length >= 5 &&
          !["citadel", "basin", "sanctuary", "foundry"].includes(t.toLowerCase())
      );
    for (const tok of tokens) {
      candidates.push(new RegExp(`(?:#|\\b)${escapeRegExp(tok)}\\b`, "i"));
    }

    for (const rx of candidates) {
      const m = rx.exec(prose);
      if (m && typeof m.index === "number") {
        matchedLocation = loc;
        spans.push({
          start: m.index,
          end: m.index + m[0].length,
          text: m[0],
          kind: "location",
          label: loc.name,
        });
        break;
      }
    }
    if (matchedLocation) break;
  }

  // 3. Match characters
  const titleNoise = new Set([
    "lord",
    "lady",
    "elder",
    "general",
    "captain",
    "archon",
    "magister",
    "envoy",
    "high",
    "master",
  ]);
  const matchedParticipants: Array<{
    character_id: string;
    character_name: string;
    role: string;
  }> = [];

  for (const char of context.characters) {
    const atSlug = char.name.toLowerCase().replace(/\s+/g, "");
    const candidates: RegExp[] = [
      new RegExp(`@${escapeRegExp(atSlug)}\b`, "i"),
      new RegExp(`\\b${escapeRegExp(char.name)}\\b`, "i"),
    ];
    const nameParts = char.name
      .split(/\s+/)
      .filter((p) => p.length >= 4 && !titleNoise.has(p.toLowerCase()));
    for (const part of nameParts) {
      candidates.push(new RegExp(`(?:@|\\b)${escapeRegExp(part)}\\b`, "i"));
    }

    for (const rx of candidates) {
      const m = rx.exec(prose);
      if (m && typeof m.index === "number") {
        let role = "Scene Participant";
        if (/cannon|artillery|bombard|shell|siege|strike|attack/i.test(prose)) {
          role = "Combatant / Commander";
        } else if (/toast|banquet|feast|gala|pact|treaty|accord|signed/i.test(prose)) {
          role = "Envoy / Attendee";
        }
        matchedParticipants.push({
          character_id: char.id,
          character_name: char.name,
          role,
        });
        spans.push({
          start: m.index,
          end: m.index + m[0].length,
          text: m[0],
          kind: "character",
          label: char.name,
        });
        break;
      }
    }
  }

  // 4. Flashback detection
  const fbMatch = /\b(flashback|memory of|remembered|recalled|years earlier)\b/i.exec(
    prose
  );
  const isFlashback = Boolean(fbMatch);
  if (fbMatch && typeof fbMatch.index === "number") {
    spans.push({
      start: fbMatch.index,
      end: fbMatch.index + fbMatch[0].length,
      text: fbMatch[0],
      kind: "flashback",
      label: "Flashback",
    });
  }

  // 5. Tags + spans
  const eventTags: string[] = [];
  for (const { tag, regex } of TAG_PATTERNS) {
    const rx = new RegExp(regex.source, "gi");
    let m: RegExpExecArray | null;
    while ((m = rx.exec(prose)) !== null) {
      if (!eventTags.includes(tag)) eventTags.push(tag);
      spans.push({
        start: m.index,
        end: m.index + m[0].length,
        text: m[0],
        kind: "tag",
        label: `#${tag}`,
      });
    }
  }

  // 6. Category inference
  let category: DeterministicExtractedScene["category"] = "Historical";
  if (/\b(battle|siege|cannon|artillery|bombard|army|vanguard|ambush|attack)\b/i.test(prose)) {
    category = "Battle";
  } else if (/\b(treaty|pact|banquet|toast|accord|truce|diplomatic|gala|envoy)\b/i.test(prose)) {
    category = "Diplomatic";
  } else if (/\b(assassinat|coup|council|senate|vote|throne)\b/i.test(prose)) {
    category = "Political";
  } else if (/\b(oath|festival|ceremony|temple|sanctuary)\b/i.test(prose)) {
    category = "Cultural";
  } else if (/\b(foundry|forge|barge|shipyard|mine)\b/i.test(prose)) {
    category = "Industrial";
  }

  const title = matchedLocation
    ? `Draft: ${category} Scene at ${matchedLocation.name} (${context.era_label} ${year})`
    : `Draft: Extracted Scene (${context.era_label} ${year})`;

  return {
    title,
    year,
    category,
    location_id: matchedLocation?.id ?? null,
    location_name: matchedLocation?.name ?? null,
    event_tags: eventTags,
    is_flashback: isFlashback,
    participants: matchedParticipants,
    spans: resolveNonOverlappingSpans(spans),
  };
}

export interface ProseFixSyncInput {
  eraLabel?: string;
  newYear?: number | null;
  removedTag?: string | null;
  markFlashback?: boolean;
}

/**
 * Synchronizes the chapter prose textarea after a 1-click fix or sandbox edit
 * so recompiling the prose does not reintroduce the contradiction the author just fixed.
 */
export function syncProseAfterFix(
  prose: string,
  fix: ProseFixSyncInput
): string {
  let next = prose;

  if (typeof fix.newYear === "number" && Number.isFinite(fix.newYear)) {
    const eraEscaped = escapeRegExp(fix.eraLabel || "Year");
    const yearWithPrefix = new RegExp(
      `((?:year|${eraEscaped}|yr)\\s+)\\d{1,4}`,
      "i"
    );
    if (yearWithPrefix.test(next)) {
      next = next.replace(yearWithPrefix, `$1${fix.newYear}`);
    } else if (/\bin\s+\d{3,4}\b/i.test(next)) {
      next = next.replace(/(\bin\s+)\d{3,4}\b/i, `$1${fix.newYear}`);
    }
  }

  if (fix.removedTag) {
    const tag = fix.removedTag.trim().toLowerCase();
    // Remove explicit hashtag form if present
    next = next.replace(new RegExp(`\\s*#${escapeRegExp(tag)}\\b`, "gi"), "");

    if (tag === "artillery") {
      next = next
        .replace(/\bdirects\s+the\s+cannons\b/gi, "observes the siege")
        .replace(/\bartillery\s+/gi, "")
        .replace(/\b(artillery|cannon|cannons|bombard|shelling|mortar|howitzer)\b/gi, "supply lines");
    } else {
      const matchedPattern = TAG_PATTERNS.find((p) => p.tag === tag);
      if (matchedPattern) {
        const rx = new RegExp(matchedPattern.regex.source, "gi");
        next = next.replace(rx, "").replace(/\s{2,}/g, " ");
      }
    }
  }

  if (fix.markFlashback) {
    if (!/\b(flashback|memory of|remembered|recalled|years earlier)\b/i.test(next)) {
      next = `${next.trimEnd()} (Flashback)`;
    }
  }

  return next.replace(/\s{2,}/g, " ").trim();
}
