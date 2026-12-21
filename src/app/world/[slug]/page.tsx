import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, ShieldCheck } from "lucide-react";
import { createAnonServerClient } from "@/lib/amplify-server";
import { fetchPublishedWorldBundleBySlug } from "@/lib/world-data";
import { WorldGraph } from "@/components/WorldGraph";

export const dynamic = "force-dynamic";

export default async function PublicWikiPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let bundle = null;
  try {
    const client = createAnonServerClient();
    bundle = await fetchPublishedWorldBundleBySlug(client, slug);
  } catch {
    bundle = null;
  }

  if (!bundle) {
    notFound();
  }

  const factionById = new Map(bundle.factions.map((f) => [f.id, f]));
  const locationById = new Map(bundle.locations.map((l) => [l.id, l]));
  const characterById = new Map(bundle.characters.map((c) => [c.id, c]));

  return (
    <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-14">
      {/* Masthead & Single Dignified Verification Seal */}
      <header className="space-y-6 border-b border-white/[0.08] pb-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/demo"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-400 hover:text-amber-300 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Live Demo Studio
          </Link>

          <div
            title="Served via PostgreSQL Row-Level Security: only is_published = true canon entries are returned; private drafts and continuity warnings never leave the database."
            className="inline-flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/[0.07] px-3 py-1.5 font-mono text-[11px] text-emerald-300"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>Timeline &amp; Vow Checked</span>
            <span className="text-emerald-700">·</span>
            <span className="text-stone-300 tabular-nums">
              RLS Published Canon ({bundle.events.length} Events ·{" "}
              {bundle.characters.length} Characters)
            </span>
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-amber-400/90">
            <BookOpen className="h-3.5 w-3.5" />
            Published Canon Encyclopedia
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-[-0.02em] text-stone-100 leading-[1.05]">
            {bundle.world.name}
          </h1>
          {bundle.world.tagline && (
            <p className="font-serif italic text-xl sm:text-2xl text-amber-200/85 leading-snug max-w-prose">
              {bundle.world.tagline}
            </p>
          )}
          {bundle.world.summary && (
            <p className="pt-1 text-base text-stone-300 leading-relaxed max-w-prose">
              {bundle.world.summary}
            </p>
          )}
        </div>
      </header>

      {/* Book-Grade Chronology */}
      <section className="space-y-6">
        <div className="flex items-baseline justify-between border-b border-white/[0.07] pb-3">
          <h2 className="font-serif text-3xl font-semibold text-stone-100">
            Established Chronology
          </h2>
          <span className="font-mono text-[11px] uppercase tracking-wider text-stone-500 tabular-nums">
            {bundle.events.length} Published Entries
          </span>
        </div>

        <ol className="relative space-y-8 border-l border-white/[0.1] pl-6 sm:pl-8">
          {bundle.events.map((ev) => {
            const loc = ev.location_id ? locationById.get(ev.location_id) : null;
            const participants = bundle.participants
              .filter((p) => p.event_id === ev.id)
              .map((p) => ({
                char: characterById.get(p.character_id),
                role: p.role,
              }))
              .filter((x) => x.char);

            return (
              <li key={ev.id} className="relative space-y-2">
                <span className="absolute -left-[29px] sm:-left-[37px] top-1.5 h-2.5 w-2.5 rounded-full bg-amber-400 ring-4 ring-[#0a0c10]" />

                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="font-mono text-xs font-semibold tabular-nums text-amber-300">
                    {bundle.world.era_label} {ev.year}
                  </span>
                  <span className="text-stone-700">·</span>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-stone-400">
                    {ev.category}
                  </span>
                  {loc && (
                    <>
                      <span className="text-stone-700">·</span>
                      <span className="text-xs text-stone-400">{loc.name}</span>
                    </>
                  )}
                </div>

                <h3 className="font-serif text-2xl font-semibold text-stone-100 leading-snug">
                  {ev.title}
                </h3>

                <p className="text-sm sm:text-base text-stone-300 leading-relaxed max-w-prose">
                  {ev.summary}
                </p>

                {participants.length > 0 && (
                  <p className="pt-1 text-xs text-stone-500">
                    <span className="font-mono uppercase tracking-wider text-stone-500 mr-2">
                      Figures:
                    </span>
                    {participants.map((p, i) => (
                      <span key={p.char!.id} className="text-stone-300">
                        {p.char!.name}
                        <span className="text-stone-500"> ({p.role})</span>
                        {i < participants.length - 1 ? " · " : ""}
                      </span>
                    ))}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {/* Interactive Relationship Graph */}
      <section className="space-y-5">
        <div className="flex items-baseline justify-between border-b border-white/[0.07] pb-3">
          <h2 className="font-serif text-3xl font-semibold text-stone-100">
            Allegiances &amp; Relationships
          </h2>
          <span className="font-mono text-[11px] uppercase tracking-wider text-stone-500 tabular-nums">
            {bundle.relationships.length} Links
          </span>
        </div>
        <WorldGraph
          characters={bundle.characters}
          factions={bundle.factions}
          relationships={bundle.relationships}
          eraLabel={bundle.world.era_label}
        />
      </section>

      {/* Dramatis Personae */}
      <section className="space-y-6">
        <div className="flex items-baseline justify-between border-b border-white/[0.07] pb-3">
          <h2 className="font-serif text-3xl font-semibold text-stone-100">
            Dramatis Personae
          </h2>
          <span className="font-mono text-[11px] uppercase tracking-wider text-stone-500 tabular-nums">
            {bundle.characters.length} Figures
          </span>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {bundle.characters.map((c) => {
            const faction = c.faction_id ? factionById.get(c.faction_id) : null;
            return (
              <div
                key={c.id}
                className="rounded-xl border border-white/[0.08] bg-[#0f1218] p-5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-stone-100 leading-tight">
                      {c.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-stone-400">
                      {c.title}
                      {faction ? ` · ${faction.name}` : ""}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-[11px] uppercase tracking-wider ${
                      c.status === "deceased"
                        ? "text-red-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {c.status}
                  </span>
                </div>

                <p className="text-sm text-stone-300 leading-relaxed">{c.bio}</p>

                <div className="pt-1 font-mono text-[11px] tabular-nums text-stone-500">
                  Born {bundle.world.era_label} {c.birth_year ?? "?"}
                  {c.death_year
                    ? ` — Died ${bundle.world.era_label} ${c.death_year}`
                    : " — Present"}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Factions & Key Locations */}
      <section className="grid gap-10 md:grid-cols-2">
        <div className="space-y-5">
          <h2 className="font-serif text-3xl font-semibold text-stone-100 border-b border-white/[0.07] pb-3">
            Great Factions
          </h2>
          <div className="space-y-4">
            {bundle.factions.map((f) => (
              <div
                key={f.id}
                className="rounded-xl border border-white/[0.08] bg-[#0f1218] p-5 space-y-1.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3
                    className="font-serif text-xl font-semibold"
                    style={{ color: f.color }}
                  >
                    {f.name}
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-stone-500">
                    Est. {bundle.world.era_label} {f.founded_year}
                  </span>
                </div>
                {f.motto && (
                  <p className="font-serif italic text-sm text-stone-400">
                    &ldquo;{f.motto}&rdquo;
                  </p>
                )}
                <p className="pt-1 text-xs text-stone-300 leading-relaxed">
                  {f.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <h2 className="font-serif text-3xl font-semibold text-stone-100 border-b border-white/[0.07] pb-3">
            Key Locations
          </h2>
          <div className="space-y-4">
            {bundle.locations.map((l) => {
              const faction = l.controlling_faction_id
                ? factionById.get(l.controlling_faction_id)
                : null;
              return (
                <div
                  key={l.id}
                  className="rounded-xl border border-white/[0.08] bg-[#0f1218] p-5 space-y-1.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-serif text-xl font-semibold text-stone-100">
                      {l.name}
                    </h3>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        l.destroyed_year ? "text-red-400" : "text-emerald-400"
                      }`}
                    >
                      {l.destroyed_year
                        ? `Destroyed ${bundle.world.era_label} ${l.destroyed_year}`
                        : l.status}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500">
                    {l.region}
                    {faction ? ` · ${faction.name}` : ""}
                  </p>
                  <p className="pt-1 text-xs text-stone-300 leading-relaxed">
                    {l.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </article>
  );
}
