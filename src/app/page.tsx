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
            AWS Amplify Gen 3 · PostgreSQL 17 + RLS · Amazon Nova Tool Calling
          </div>

          <h1 className="mt-6 font-serif text-5xl sm:text-6xl font-bold tracking-tight text-zinc-100 leading-[1.05]">
            A Continuity Compiler for{" "}
            <span className="text-amber-400">Sprawling Fictional Worlds</span>
          </h1>

          <p className="mt-5 text-base sm:text-lg text-zinc-400 leading-relaxed">
            LoreKeeper is a{" "}
            <span className="text-zinc-200 font-medium">
              continuity compiler and spoiler-proof wiki
            </span>{" "}
            for novelists, tabletop RPG GMs, and indie game writers—not another AI
            chatbot. Catch dead commanders in later battles, scenes in razed or
            unbuilt cities, and broken character oaths before you publish, while
            PostgreSQL Row-Level Security keeps unpublished plot twists hidden from
            readers.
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

        {/* Hybrid Compiler Architecture Preview */}
        <div className="mx-auto mt-14 max-w-4xl rounded-2xl border border-zinc-800 bg-[#0d1017] p-6 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-4">
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
              <span className="ml-2">
                Hybrid Compiler Architecture · POST /api/canon-check
              </span>
            </div>
            <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 font-mono text-[11px] text-amber-300">
              SQL-First Pipeline · Zero Chatbot Slop
            </span>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-sky-500/30 bg-sky-950/15 p-4">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-sky-300">
                <span className="inline-flex items-center gap-1.5">
                  <Database className="h-3.5 w-3.5" />
                  Layer 1 · PostgreSQL 17 SQL RPC ($0)
                </span>
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                  LIVE
                </span>
              </div>
              <h3 className="mt-2 font-serif text-lg font-semibold text-zinc-100">
                Lord Varyn Solis appears after recorded death
              </h3>
              <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                4 deterministic checks inside Postgres catch posthumous, pre-birth,
                destroyed-location, and unbuilt-location math before spending a
                single AI token.
              </p>
              <div className="mt-3 font-mono text-[11px] text-emerald-300">
                → 1-Click Fix: Move Event to Year 401 or Mark as Flashback
              </div>
            </div>

            <div className="rounded-xl border border-purple-500/30 bg-purple-950/15 p-4">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-purple-300">
                <span className="inline-flex items-center gap-1.5">
                  <Cpu className="h-3.5 w-3.5" />
                  Layer 2 · Amazon Nova Tool Calling
                </span>
                <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] text-purple-200">
                  SCHEMA + ZOD
                </span>
              </div>
              <h3 className="mt-2 font-serif text-lg font-semibold text-zinc-100">
                Elder Mira violates the Bloodless Oath
              </h3>
              <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                Converse API <code className="text-purple-200">toolConfig</code>{" "}
                forces strict <code className="text-purple-200">report_canon_contradictions</code>{" "}
                JSON output to catch narrative hypocrisy—degrading cleanly to Layer 1
                SQL with full payload inspection if Bedrock authorization is pending.
              </p>
              <div className="mt-3 font-mono text-[11px] text-purple-300">
                → Model: global.amazon.nova-2-lite-v1:0 · Zod-validated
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
              keys across Worlds, Factions, Locations, Characters, Events, Participants, and
              Relationships—plus a 5-check <code className="text-zinc-300">SECURITY INVOKER</code>{" "}
              SQL Canon RPC.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/40 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-serif text-2xl font-semibold text-zinc-100">
              SQL-First Continuity Compiler
            </h2>
            <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
              Lifespans, location founding/destruction dates, and character sworn vows
              (CANON-001 through CANON-005) compile deterministically in PostgreSQL 17 at $0
              token cost with 1-click fixes or Intentional Exceptions—plus an optional Amazon
              Nova Converse deep prose pass.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/40 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <Lock className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-serif text-2xl font-semibold text-zinc-100">
              Spoiler-Proof RLS Public Wikis
            </h2>
            <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
              PostgreSQL Row-Level Security keeps unpublished plot twists and continuity
              warnings strictly private to the creator while serving published canon as a
              clean, shareable SSR wiki—verifiable live inside the <code className="text-zinc-300">/demo</code>{" "}
              split preview.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
