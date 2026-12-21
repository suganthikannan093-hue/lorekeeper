"use client";

import { useMemo } from "react";
import {
  BookOpenText,
  Calendar,
  Download,
  Loader2,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Tag,
  Users,
} from "lucide-react";
import {
  extractSceneFromProse,
  type ProseHighlightSpan,
} from "@/lib/prose-extract";
import type { WorldBundle } from "@/lib/types";

export const DEFAULT_DEMO_PROSE =
  "In Year 405, Lord Varyn Solis leads the artillery siege of Ashfield while Elder Mira directs the cannons.";

interface ProseFrontDoorProps {
  bundle: WorldBundle;
  prose: string;
  onProseChange: (next: string) => void;
  busyAction: string | null;
  unresolvedErrors: number;
  intentionalExceptions: number;
  onCompileProse: (prose: string) => Promise<void>;
}

const SPAN_STYLES: Record<ProseHighlightSpan["kind"], string> = {
  year: "bg-amber-500/18 text-amber-200 border-b border-amber-400/60 px-1 rounded-sm tabular-nums",
  character: "bg-sky-500/18 text-sky-200 border-b border-sky-400/60 px-1 rounded-sm",
  location: "bg-emerald-500/18 text-emerald-200 border-b border-emerald-400/60 px-1 rounded-sm",
  tag: "bg-rose-500/18 text-rose-200 border-b border-rose-400/60 px-1 rounded-sm",
  flashback: "bg-violet-500/18 text-violet-200 border-b border-violet-400/60 px-1 rounded-sm",
};

function yamlString(val: string): string {
  return JSON.stringify(val);
}

export function ProseFrontDoor({
  bundle,
  prose,
  onProseChange,
  busyAction,
  unresolvedErrors,
  intentionalExceptions,
  onCompileProse,
}: ProseFrontDoorProps) {
  const preview = useMemo(
    () =>
      extractSceneFromProse(prose, {
        era_label: bundle.world.era_label,
        locations: bundle.locations,
        characters: bundle.characters,
        events: bundle.events,
      }),
    [prose, bundle.world.era_label, bundle.locations, bundle.characters, bundle.events]
  );

  const highlightedParts = useMemo(() => {
    const parts: Array<{ text: string; span?: ProseHighlightSpan }> = [];
    let cursor = 0;
    for (const span of preview.spans) {
      if (span.start > cursor) {
        parts.push({ text: prose.slice(cursor, span.start) });
      }
      parts.push({ text: prose.slice(span.start, span.end), span });
      cursor = span.end;
    }
    if (cursor < prose.length) {
      parts.push({ text: prose.slice(cursor) });
    }
    return parts;
  }, [prose, preview.spans]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (prose.trim().length < 15) return;
    await onCompileProse(prose.trim());
  }

  function handleExportMarkdown() {
    const charLines =
      preview.participants.length > 0
        ? preview.participants
            .map((p) => `  - ${yamlString(p.character_name)}`)
            .join("\n")
        : "  []";
    const tagLines =
      preview.event_tags.length > 0
        ? preview.event_tags.map((t) => `  - ${yamlString(t)}`).join("\n")
        : "  []";

    const frontmatter = [
      "---",
      `world: ${yamlString(bundle.world.name)}`,
      `extracted_year: ${preview.year}`,
      preview.participants.length > 0 ? `characters:\n${charLines}` : "characters: []",
      `location: ${preview.location_name ? yamlString(preview.location_name) : "null"}`,
      preview.event_tags.length > 0 ? `tags:\n${tagLines}` : "tags: []",
      `unresolved_errors: ${unresolvedErrors}`,
      `intentional_exceptions: ${intentionalExceptions}`,
      'checked_with: "PostgreSQL 17 RPC"',
      "---",
      "",
      prose.trim(),
      "",
    ].join("\n");

    const blob = new Blob([frontmatter], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lorekeeper-verified-scene.md";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const isCompiling = busyAction === "prose-lint";

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-white/[0.1] border-t-2 border-t-amber-500/70 bg-[#0f1218] p-5 sm:p-6 space-y-4 shadow-[0_12px_36px_rgba(0,0,0,0.3)]"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-amber-400">
            <BookOpenText className="h-3.5 w-3.5" />
            Step 1 · Paste a Chapter Draft
          </div>
          <h2 className="mt-1 font-serif text-2xl font-semibold text-stone-100">
            Compile Prose Against Living Canon
          </h2>
          <p className="mt-1 max-w-prose text-xs text-stone-400 leading-relaxed">
            Edit any character, year, location, or action below. LoreKeeper highlights
            matched canon entities live and checks your draft in PostgreSQL 17 at $0 LLM
            tokens.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onProseChange(DEFAULT_DEMO_PROSE)}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-stone-300 hover:bg-white/[0.07] transition cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          Reset Example
        </button>
      </div>

      <textarea
        rows={3}
        value={prose}
        onChange={(e) => onProseChange(e.target.value)}
        placeholder="Paste a paragraph from your next chapter (e.g., In Year 405, Lord Varyn Solis leads the artillery siege of Ashfield while Elder Mira directs the cannons.)"
        className="w-full rounded-lg border border-white/[0.1] bg-[#090b0f] px-4 py-3 font-serif text-base sm:text-lg leading-relaxed text-stone-100 placeholder:text-stone-600 focus:border-amber-500/60 focus:outline-none"
      />

      {/* Live Highlighted Prose Spans */}
      {prose.trim().length > 0 && (
        <div className="rounded-lg border border-white/[0.07] bg-[#0b0d12] px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-stone-500">
            <span>Extracted Entities (Preview Before Saving)</span>
            <span className="flex flex-wrap items-center gap-3">
              <span className="text-amber-300">● Year</span>
              <span className="text-sky-300">● Character</span>
              <span className="text-emerald-300">● Location</span>
              <span className="text-rose-300">● Action Tag</span>
            </span>
          </div>

          <p className="font-serif text-base leading-relaxed text-stone-200 max-w-prose">
            {highlightedParts.map((part, idx) =>
              part.span ? (
                <span
                  key={idx}
                  title={part.span.label}
                  className={SPAN_STYLES[part.span.kind]}
                >
                  {part.text}
                </span>
              ) : (
                <span key={idx}>{part.text}</span>
              )
            )}
          </p>

          {/* Compact Entity Summary Strip */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/[0.06] pt-2.5 text-xs text-stone-300">
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-amber-300">
              <Calendar className="h-3 w-3 opacity-80" />
              {bundle.world.era_label} {preview.year}
            </span>

            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <MapPin className="h-3 w-3 opacity-80" />
              {preview.location_name ?? "No location matched"}
            </span>

            {preview.participants.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-sky-200">
                <Users className="h-3 w-3 opacity-80" />
                {preview.participants.map((p) => p.character_name).join(", ")}
              </span>
            ) : (
              <span className="text-stone-500 italic">No known characters matched</span>
            )}

            {preview.event_tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-rose-300"
              >
                <Tag className="h-3 w-3 opacity-80" />#{tag}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="text-xs text-stone-500">
          Try changing <code className="font-mono text-stone-300">Ashfield</code> to{" "}
          <code className="font-mono text-stone-300">Khazara</code> (razed in 402) or{" "}
          <code className="font-mono text-stone-300">Year 405</code> to{" "}
          <code className="font-mono text-stone-300">Year 401</code>.
        </span>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={prose.trim().length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-stone-200 hover:border-amber-500/40 hover:text-amber-200 disabled:opacity-50 transition cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-amber-400" />
            Export Verified .md
          </button>

          <button
            type="submit"
            disabled={busyAction !== null || prose.trim().length < 15}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-stone-950 shadow-sm hover:bg-amber-400 disabled:opacity-50 transition cursor-pointer"
          >
            {isCompiling ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5" />
            )}
            Compile Prose &amp; Check Canon
          </button>
        </div>
      </div>
    </form>
  );
}
