"use client";

import { useMemo, useState } from "react";
import {
  BookOpenText,
  Calendar,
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
  busyAction: string | null;
  onCompileProse: (prose: string) => Promise<void>;
}

const SPAN_STYLES: Record<ProseHighlightSpan["kind"], string> = {
  year: "bg-amber-500/20 text-amber-200 border-b border-amber-400/70 px-1 rounded-sm",
  character: "bg-cyan-500/20 text-cyan-200 border-b border-cyan-400/70 px-1 rounded-sm",
  location: "bg-emerald-500/20 text-emerald-200 border-b border-emerald-400/70 px-1 rounded-sm",
  tag: "bg-rose-500/20 text-rose-200 border-b border-rose-400/70 px-1 rounded-sm",
  flashback: "bg-purple-500/20 text-purple-200 border-b border-purple-400/70 px-1 rounded-sm",
};

export function ProseFrontDoor({
  bundle,
  busyAction,
  onCompileProse,
}: ProseFrontDoorProps) {
  const [prose, setProse] = useState(DEFAULT_DEMO_PROSE);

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

  const isCompiling = busyAction === "prose-lint";

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-amber-500/35 bg-gradient-to-br from-amber-500/10 via-zinc-900/95 to-zinc-950 p-5 space-y-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-amber-300">
            <BookOpenText className="h-3.5 w-3.5" />
            Paste a Chapter Draft — Compile Prose Against Canon
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Edit any character, year, location, or action below. LoreKeeper highlights
            extracted entities live and compiles your draft against PostgreSQL 17 rules in
            milliseconds for $0 LLM tokens.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setProse(DEFAULT_DEMO_PROSE)}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-zinc-700 bg-zinc-900/90 px-2.5 py-1.5 text-[11px] text-zinc-300 hover:bg-zinc-800 cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          Reset Example
        </button>
      </div>

      <textarea
        rows={3}
        value={prose}
        onChange={(e) => setProse(e.target.value)}
        placeholder="Paste a paragraph from your next chapter (e.g., In Year 405, Lord Varyn Solis leads the artillery siege of Ashfield while Elder Mira directs the cannons.)"
        className="w-full rounded-xl border border-zinc-700/80 bg-zinc-950/90 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
      />

      {/* Live Highlighted Prose Spans */}
      {prose.trim().length > 0 && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
            <span>LIVE EXTRACTED PROSE SPANS (BEFORE SAVING)</span>
            <span className="flex flex-wrap items-center gap-2 text-[10px]">
              <span className="text-amber-300">■ Year</span>
              <span className="text-cyan-300">■ Character</span>
              <span className="text-emerald-300">■ Location</span>
              <span className="text-rose-300">■ Action Tag</span>
            </span>
          </div>

          <p className="text-sm leading-relaxed text-zinc-300">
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

          {/* Structured Entity Pills */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-amber-200">
              <Calendar className="h-3 w-3" />
              {bundle.world.era_label} {preview.year}
            </span>

            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-200">
              <MapPin className="h-3 w-3" />
              {preview.location_name ?? "No location matched"}
            </span>

            {preview.participants.length > 0 ? (
              preview.participants.map((p) => (
                <span
                  key={p.character_id}
                  className="inline-flex items-center gap-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-cyan-200"
                >
                  <Users className="h-3 w-3" />
                  {p.character_name}
                </span>
              ))
            ) : (
              <span className="text-zinc-500 italic">No known characters matched</span>
            )}

            {preview.event_tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 font-mono text-rose-200"
              >
                <Tag className="h-3 w-3" />#{tag}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[11px] text-zinc-400">
          Tip: Try changing <code className="text-amber-300">Ashfield</code> to{" "}
          <code className="text-amber-300">Khazara</code> (razed in 402) or{" "}
          <code className="text-amber-300">Year 405</code> to{" "}
          <code className="text-amber-300">Year 401</code>.
        </span>

        <button
          type="submit"
          disabled={busyAction !== null || prose.trim().length < 15}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50 transition cursor-pointer"
        >
          {isCompiling ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5" />
          )}
          Compile Prose &amp; Check Canon
        </button>
      </div>
    </form>
  );
}
