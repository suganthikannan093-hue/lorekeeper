import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Cpu,
  Database,
  Lock,
  SearchCheck,
  ShieldCheck,
  Terminal,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="relative overflow-hidden">
      {/* Subtle atmospheric glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[780px] -translate-x-1/2 rounded-full bg-amber-500/10 blur-[120px]"
      />

      <section className="relative mx-auto max-w-7xl px-4 pt-16 pb-20 sm:px-6 lg:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1 text-xs font-mono text-amber-300">
            <Terminal className="h-3.5 w-3.5" />
            AWS Amplify Gen 3 · PostgreSQL 17 Continuity Compiler + Row-Level Security
          </div>

          <h1 className="mt-6 font-serif text-5xl sm:text-6xl font-bold tracking-tight text-zinc-100 leading-[1.05]">
            A Continuity Compiler for{" "}
            <span className="text-amber-400">Serialized Fiction &amp; Campaigns</span>
          </h1>

          <p className="mt-5 text-base sm:text-lg text-zinc-400 leading-relaxed">
            <span className="text-zinc-200 font-medium">
              Other tools remember your world; LoreKeeper checks whether it still makes
              sense.
            </span>{" "}
            Built for serialized-fiction authors and campaign GMs publishing recurring
            chapters, PostgreSQL 17 catches dead commanders, destroyed cities, broken
            character vows, and your own custom rules before readers do—while Row-Level
            Security keeps unpublished drafts out of your reader wiki.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/demo"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-zinc-950 shadow-xl shadow-amber-500/20 hover:bg-amber-400 transition"
            >
              <SearchCheck className="h-4 w-4" />
              Try Live Demo (No Sign-Up)
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/world/shattered-reach"
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-5 py-3 text-sm font-medium text-zinc-200 hover:border-amber-500/40 hover:text-amber-200 transition"
            >
              <BookOpen className="h-4 w-4" />
              Browse Public Wiki (SSR)
            </Link>

            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-5 py-3 text-sm font-medium text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 transition"
            >
              Open Creator Studio
            </Link>
          </div>
        </div>

        {/* SQL-First Compiler Architecture Preview */}
        <div className="mx-auto mt-14 max-w-4xl rounded-2xl border border-zinc-800 bg-[#0d1017] p-6 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-4">
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
              <span className="ml-2">
                SQL-First Compiler Architecture · POST /api/canon-check
              </span>
            </div>
            <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 font-mono text-[11px] text-amber-300">
              5 Built-In SQL Rules + Custom Rules · $0 LLM Tokens
            </span>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-sky-500/30 bg-sky-950/15 p-4">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-sky-300">
                <span className="inline-flex items-center gap-1.5">
                  <Database className="h-3.5 w-3.5" />
                  Core Engine · PostgreSQL 17 SQL RPC ($0)
                </span>
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                  LIVE
                </span>
              </div>
              <h3 className="mt-2 font-serif text-lg font-semibold text-zinc-100">
                CANON-001..005 &amp; Author-Defined Rules
              </h3>
              <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                5 built-in SQL checks catch posthumous characters (CANON-001), pre-birth
                appearances (CANON-002), razed or unbuilt locations (CANON-003/004), and
                broken sworn vows like Elder Mira&apos;s Bloodless Oath (CANON-005)—plus
                custom rules you define in <code className="text-sky-200">canon_rules</code>.
              </p>
              <div className="mt-3 font-mono text-[11px] text-emerald-300">
                → 1-Click Fix or Intentional Exception (Ghost / Flashback / Oath Break)
              </div>
            </div>

            <div className="rounded-xl border border-purple-500/30 bg-purple-950/15 p-4">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-purple-300">
                <span className="inline-flex items-center gap-1.5">
                  <Cpu className="h-3.5 w-3.5" />
                  Optional Pass · Amazon Nova Converse
                </span>
                <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] text-purple-200">
                  OPTIONAL · ZOD
                </span>
              </div>
              <h3 className="mt-2 font-serif text-lg font-semibold text-zinc-100">
                Subtle Prose &amp; Voice Review (When Enabled)
              </h3>
              <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                An optional Converse API <code className="text-purple-200">toolConfig</code>{" "}
                pass with Zod validation checks subtler narrative tone when Bedrock is
                authorized—protected by a circuit breaker so the live app stays fast and
                honest on deterministic SQL when restricted.
              </p>
              <div className="mt-3 font-mono text-[11px] text-purple-300">
                → Inspectable schema &amp; unit tests in /demo drawer
              </div>
            </div>
          </div>
        </div>

        {/* 3 Architectural Pillars */}
        <div className="mt-16 grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/40 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400">
              <Database className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-serif text-2xl font-semibold text-zinc-100">
              Relational by Nature
            </h2>
            <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
              Built on Amplify Gen 3&apos;s serverless PostgreSQL 17 with normalized foreign
              keys across Worlds, Factions, Locations, Characters, Events, Participants,
              Relationships, and Author-Defined Rules—compiled inside a{" "}
              <code className="text-zinc-300">SECURITY INVOKER</code> SQL RPC.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/40 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-serif text-2xl font-semibold text-zinc-100">
              Paste Prose, Compile Canon
            </h2>
            <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
              Paste a chapter draft directly in <code className="text-zinc-300">/demo</code>{" "}
              to highlight entities live, catch contradictions across 5 built-in rules plus
              custom rules at $0 token cost, apply 1-click fixes, or record deliberate
              Intentional Exceptions like ghosts and flashbacks.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/40 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <Lock className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-serif text-2xl font-semibold text-zinc-100">
              Spoiler-Safe RLS Public Wikis
            </h2>
            <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
              PostgreSQL Row-Level Security keeps unpublished plot twists and continuity
              warnings strictly private to the creator while serving published canon as a
              clean, shareable SSR wiki—verifiable live inside the{" "}
              <code className="text-zinc-300">/demo</code> split preview.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
