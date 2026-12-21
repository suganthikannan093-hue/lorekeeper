import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Lock,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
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
  const charById = new Map(bundle.characters.map((c) => [c.id, c]));

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-10">
      {/* Header */}
      <div className="border-b border-zinc-800 pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={bundle.world.is_demo ? "/demo" : "/"}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-amber-300 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {bundle.world.is_demo ? "Back to Live Demo Studio" : "Back to LoreKeeper"}
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-[11px] font-mono text-sky-300">
              <ShieldCheck className="h-3 w-3" />
              Timeline &amp; Vow Checked
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-mono text-emerald-300">
              <Lock className="h-3 w-3" />
              Public SSR Wiki · Unpublished Drafts Filtered by PostgreSQL RLS
            </span>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-amber-400">
          <BookOpen className="h-4 w-4" />
          Published Canon Encyclopedia
        </div>
        <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-bold text-zinc-100">
          {bundle.world.name}
        </h1>
        {bundle.world.tagline && (
          <p className="mt-2 font-serif text-xl italic text-amber-200/80">
            {bundle.world.tagline}
          </p>
        )}
        <p className="mt-3 max-w-3xl text-sm text-zinc-400 leading-relaxed">
          {bundle.world.summary}
        </p>

        <div className="mt-5 inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3.5 py-2 text-xs text-zinc-400">
          <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
          Showing only <code className="text-emerald-300">is_published = true</code>{" "}
          canon entries ({bundle.events.length} events · {bundle.characters.length}{" "}
          characters). Private draft events and continuity warnings never appear here.
        </div>
      </div>

      {/* Published Timeline */}
      <section>
        <h2 className="font-serif text-3xl font-semibold text-zinc-100 mb-5">
          Established Chronology
        </h2>
        <div className="relative space-y-4 pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-zinc-800">
          {bundle.events.map((event) => {
            const loc = event.location_id
              ? locationById.get(event.location_id)
              : null;
            const participants = bundle.participants.filter(
              (p) => p.event_id === event.id
            );

            return (
              <article
                key={event.id}
                className="relative rounded-xl border border-zinc-800 bg-zinc-900/40 p-5"
              >
                <span className="absolute -left-[22px] top-6 h-3 w-3 rounded-full border-2 border-[#0a0c10] bg-amber-400" />
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 font-bold text-amber-300">
                    {bundle.world.era_label} {event.year}
                  </span>
                  <span className="text-zinc-400">{event.category}</span>
                </div>
                <h3 className="mt-2 font-serif text-2xl font-semibold text-zinc-100">
                  {event.title}
                </h3>
                <p className="mt-1.5 text-sm text-zinc-300 leading-relaxed">
                  {event.summary}
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {loc && (
                    <span className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-zinc-300">
                      <MapPin className="h-3 w-3 text-amber-400" />
                      {loc.name}
                    </span>
                  )}
                  {participants.map((part) => {
                    const char = charById.get(part.character_id);
                    if (!char) return null;
                    return (
                      <span
                        key={part.id}
                        className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-zinc-300"
                      >
                        <Users className="h-3 w-3 text-zinc-500" />
                        {char.name} ·{" "}
                        <span className="text-zinc-500">{part.role}</span>
                      </span>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Interactive Relationship Graph */}
      <section>
        <h2 className="font-serif text-3xl font-semibold text-zinc-100 mb-5">
          Allegiances &amp; Relationships
        </h2>
        <WorldGraph
          characters={bundle.characters}
          factions={bundle.factions}
          relationships={bundle.relationships}
          eraLabel={bundle.world.era_label}
        />
      </section>

      {/* Factions & Locations */}
      <section className="grid gap-8 lg:grid-cols-2">
        <div>
          <h2 className="font-serif text-3xl font-semibold text-zinc-100 mb-4">
            Great Factions
          </h2>
          <div className="space-y-3">
            {bundle.factions.map((f) => (
              <div
                key={f.id}
                className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4"
              >
                <div className="flex items-center justify-between">
                  <h3
                    className="font-serif text-xl font-semibold"
                    style={{ color: f.color }}
                  >
                    {f.name}
                  </h3>
                  <span className="font-mono text-xs text-zinc-500">
                    Est. {bundle.world.era_label} {f.founded_year ?? "?"}
                  </span>
                </div>
                <p className="text-xs italic text-zinc-400 mt-0.5">
                  &ldquo;{f.motto}&rdquo;
                </p>
                <p className="mt-2 text-xs text-zinc-300 leading-relaxed">
                  {f.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="font-serif text-3xl font-semibold text-zinc-100 mb-4">
            Key Locations
          </h2>
          <div className="space-y-3">
            {bundle.locations.map((l) => {
              const faction = l.controlling_faction_id
                ? factionById.get(l.controlling_faction_id)
                : null;
              return (
                <div
                  key={l.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-xl font-semibold text-zinc-100">
                      {l.name}
                    </h3>
                    <span
                      className={`font-mono text-xs ${
                        l.destroyed_year ? "text-red-400" : "text-emerald-400"
                      }`}
                    >
                      {l.destroyed_year
                        ? `Destroyed ${bundle.world.era_label} ${l.destroyed_year}`
                        : l.status}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500">
                    {l.region}
                    {faction ? ` · ${faction.name}` : ""}
                  </p>
                  <p className="mt-2 text-xs text-zinc-300 leading-relaxed">
                    {l.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
