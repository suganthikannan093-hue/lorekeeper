import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Cpu,
  Database,
  Lock,
  SearchCheck,
  ShieldCheck,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="relative">
      {/* Above-the-Fold Hero + Literary Compiler Specimen */}
      <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 lg:pt-16">
        <div className="mx-auto max-w-3xl text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-amber-400/90">
            Continuity Compiler &amp; Spoiler-Safe Wiki for Fiction
          </p>

          <h1 className="mt-4 font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold tracking-[-0.025em] text-stone-100 leading-[1.06]">
            A Continuity Compiler for{" "}
            <span className="italic text-amber-300">Serialized Fiction</span>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base sm:text-lg text-stone-400 leading-relaxed">
            <span className="text-stone-100 font-medium">
              Other tools remember your world; LoreKeeper checks whether it still makes
              sense.
            </span>{" "}
            PostgreSQL 17 catches dead commanders, destroyed cities, broken vows, and
            author-defined rules before publication—while Row-Level Security keeps
            private drafts out of your reader wiki.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/demo"
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-stone-950 shadow-sm hover:bg-amber-400 transition"
            >
              <SearchCheck className="h-4 w-4" />
              Try Live Demo (No Sign-Up)
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/world/shattered-reach"
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.03] px-5 py-2.5 text-sm font-medium text-stone-200 hover:border-amber-500/40 hover:text-amber-200 transition"
            >
              <BookOpen className="h-4 w-4" />
              Read Public Wiki (SSR)
            </Link>

            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium text-stone-400 hover:text-stone-100 transition"
            >
              Creator Studio →
            </Link>
          </div>
        </div>

        {/* Above-the-Fold Literary Compiler Specimen */}
        <div className="mx-auto mt-11 max-w-4xl rounded-xl border border-white/[0.09] bg-[#0f1218] shadow-[0_24px_64px_rgba(0,0,0,0.45)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[#0c0f14] px-5 py-3">
            <span className="font-mono text-[11px] uppercase tracking-wider text-stone-400">
              Chapter Draft · The Shattered Reach
            </span>
            <span className="font-mono text-[11px] tabular-nums text-emerald-400">
              PostgreSQL 17 RPC · 36 ms · $0 LLM tokens
            </span>
          </div>

          <div className="px-5 py-5 border-b border-white/[0.07]">
            <p className="font-serif text-lg sm:text-xl leading-relaxed text-stone-200">
              &ldquo;In{" "}
              <span className="rounded-sm bg-amber-500/15 px-1 text-amber-200 border-b border-amber-400/60 tabular-nums">
                Year 405
              </span>
              ,{" "}
              <span className="rounded-sm bg-red-500/15 px-1 text-red-200 border-b border-red-400/60">
                Lord Varyn Solis
              </span>{" "}
              leads the{" "}
              <span className="rounded-sm bg-amber-500/15 px-1 text-amber-200 border-b border-amber-400/60">
                artillery
              </span>{" "}
              siege of Ashfield while{" "}
              <span className="rounded-sm bg-sky-500/15 px-1 text-sky-200 border-b border-sky-400/60">
                Elder Mira
              </span>{" "}
              directs the cannons.&rdquo;
            </p>
          </div>

          <div className="divide-y divide-white/[0.06]">
            <div className="flex flex-col gap-2 border-l-2 border-l-red-400/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="font-semibold text-red-300">CANON-001</span>
                  <span className="text-stone-600">·</span>
                  <span className="text-stone-400">Posthumous Participation</span>
                </div>
                <p className="text-sm text-stone-200">
                  Lord Varyn Solis died in{" "}
                  <span className="font-mono tabular-nums text-stone-100">AS 402</span>{" "}
                  — appears{" "}
                  <span className="font-mono tabular-nums text-red-300">3 years</span>{" "}
                  after recorded death.
                </p>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-emerald-300">
                1-Click Fix → Year 401 · or Ghost Exception
              </span>
            </div>

            <div className="flex flex-col gap-2 border-l-2 border-l-amber-400/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="font-semibold text-amber-300">CANON-005</span>
                  <span className="text-stone-600">·</span>
                  <span className="text-stone-400">Sworn Vow Violation</span>
                </div>
                <p className="text-sm text-stone-200">
                  Elder Mira&apos;s Bloodless Oath forbids{" "}
                  <code className="font-mono text-xs text-amber-200">artillery</code>.
                </p>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-emerald-300">
                1-Click Fix → Remove tag · or Oath Break
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Pillars */}
      <section className="border-t border-white/[0.07] bg-[#0c0e13]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 space-y-14">
          <div className="grid gap-10 md:grid-cols-3">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-amber-400/90">
                <Database className="h-3.5 w-3.5" />
                01 · Relational Canon
              </div>
              <h2 className="font-serif text-2xl font-semibold text-stone-100">
                Compiled in PostgreSQL 17
              </h2>
              <p className="text-sm text-stone-400 leading-relaxed max-w-prose">
                Five built-in rules (<code className="text-stone-300">CANON-001..005</code>)
                plus author-defined <code className="text-stone-300">canon_rules</code>{" "}
                execute inside a single <code className="text-stone-300">SECURITY INVOKER</code>{" "}
                SQL RPC at zero token cost.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-amber-400/90">
                <ShieldCheck className="h-3.5 w-3.5" />
                02 · Author Intent First
              </div>
              <h2 className="font-serif text-2xl font-semibold text-stone-100">
                Fixes &amp; Intentional Exceptions
              </h2>
              <p className="text-sm text-stone-400 leading-relaxed max-w-prose">
                Fiction has ghosts, flashbacks, and deliberate oath-breaking. Repair a
                mistake in one click, or record an Intentional Exception with your author
                note—never let an AI rewrite your prose.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-amber-400/90">
                <Lock className="h-3.5 w-3.5" />
                03 · Spoiler Shield
              </div>
              <h2 className="font-serif text-2xl font-semibold text-stone-100">
                Row-Level Security Wikis
              </h2>
              <p className="text-sm text-stone-400 leading-relaxed max-w-prose">
                PostgreSQL Row-Level Security filters unpublished drafts and continuity
                warnings at the database boundary so your public SSR reader wiki stays
                100% spoiler-free.
              </p>
            </div>
          </div>

          {/* Quiet Two-Layer Architecture Note */}
          <div className="grid gap-6 border-t border-white/[0.07] pt-10 md:grid-cols-2">
            <div className="rounded-xl border border-white/[0.08] bg-[#0f1218] p-5 space-y-2">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <Database className="h-3.5 w-3.5" />
                  Layer 1 · Core SQL Engine (Live)
                </span>
                <span className="tabular-nums text-stone-400">$0 · ~35 ms</span>
              </div>
              <h3 className="font-serif text-lg font-semibold text-stone-100">
                Deterministic Timeline, Location, Vow &amp; Custom Rules
              </h3>
              <p className="text-xs text-stone-400 leading-relaxed">
                Runs on every save and paste in <code className="text-stone-300">/demo</code>{" "}
                and Creator Studio—verifying lifespans, city lifecycles, sworn vows, and
                your own <code className="text-stone-300">CANON-CUSTOM</code> constraints.
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0f1218] p-5 space-y-2">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-stone-300">
                  <Cpu className="h-3.5 w-3.5 text-amber-400/80" />
                  Layer 2 · Optional Amazon Nova Pass
                </span>
                <span className="text-stone-500">Zod + Circuit Breaker</span>
              </div>
              <h3 className="font-serif text-lg font-semibold text-stone-100">
                Inspectable Converse Tool Schema (When Enabled)
              </h3>
              <p className="text-xs text-stone-400 leading-relaxed">
                An optional Bedrock Converse <code className="text-stone-300">toolConfig</code>{" "}
                pass checks subtler prose tone when authorized—and skips honestly without
                simulating AI output when account access is restricted.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
