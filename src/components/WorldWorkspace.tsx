"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  GitBranch,
  History,
  Loader2,
  MapPin,
  Plus,
  RotateCcw,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
} from "lucide-react";
import type {
  CanonCheck,
  CanonLinterRunResult,
  WorldBundle,
} from "@/lib/types";
import { DEMO_SCENARIOS } from "@/lib/demo-scenarios";
import { WorldGraph } from "./WorldGraph";

type TabId = "linter" | "timeline" | "graph" | "codex" | "draft";

interface WorldWorkspaceProps {
  initialBundle: WorldBundle;
  mode: "demo" | "creator";
  onTogglePublishEvent?: (eventId: string, nextPublished: boolean) => Promise<void>;
  onCreateCreatorEvent?: (payload: {
    title: string;
    year: number;
    category: string;
    location_id: string | null;
    summary: string;
    is_flashback: boolean;
    is_published: boolean;
    participant_ids: string[];
  }) => Promise<WorldBundle | null>;
}

export function WorldWorkspace({
  initialBundle,
  mode,
  onTogglePublishEvent,
  onCreateCreatorEvent,
}: WorldWorkspaceProps) {
  const [bundle, setBundle] = useState<WorldBundle>(initialBundle);
  const [activeTab, setActiveTab] = useState<TabId>("linter");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [lastRun, setLastRun] = useState<CanonLinterRunResult | null>(null);

  // Draft event form state
  const [draftTitle, setDraftTitle] = useState("");
  const [draftYear, setDraftYear] = useState("405");
  const [draftCategory, setDraftCategory] = useState("Battle");
  const [draftLocationId, setDraftLocationId] = useState<string>(
    initialBundle.locations[0]?.id ?? ""
  );
  const [draftSummary, setDraftSummary] = useState("");
  const [draftFlashback, setDraftFlashback] = useState(false);
  const [draftPublished, setDraftPublished] = useState(false);
  const [draftParticipants, setDraftParticipants] = useState<string[]>([]);
  const [proseText, setProseText] = useState("");

  const SAMPLE_PROSE =
    "In Year 406, Lord Varyn Solis raised a silver chalice inside the intact marble halls of the Citadel of Khazara, warmly toasting General Kaelen Thorne's victory while Elder Mira Oakhaven directed Verdant Veil siege cannons to shell the ridge.";

  const factionById = useMemo(
    () => new Map(bundle.factions.map((f) => [f.id, f])),
    [bundle.factions]
  );
  const locationById = useMemo(
    () => new Map(bundle.locations.map((l) => [l.id, l])),
    [bundle.locations]
  );
  const charById = useMemo(
    () => new Map(bundle.characters.map((c) => [c.id, c])),
    [bundle.characters]
  );

  const openChecks = useMemo(
    () => bundle.canonChecks.filter((c) => c.status === "open"),
    [bundle.canonChecks]
  );
  const resolvedChecks = useMemo(
    () => bundle.canonChecks.filter((c) => c.status !== "open"),
    [bundle.canonChecks]
  );
  const draftEvents = useMemo(
    () => bundle.events.filter((e) => !e.is_published),
    [bundle.events]
  );

  function showToast(type: "success" | "error" | "info", text: string) {
    setToast({ type, text });
  }

  async function handleInjectScenario(
    scenarioKey: "ashfield_paradox" | "khazara_banquet"
  ) {
    setBusyAction(`inject:${scenarioKey}`);
    setToast(null);
    try {
      const res = await fetch("/api/demo/inject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario: scenarioKey }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to inject contradiction");
      if (data.bundle) setBundle(data.bundle);
      showToast(
        "info",
        data.alreadyInjected
          ? "Scenario draft is already in PostgreSQL — click Run Hybrid Canon Check!"
          : `Injected "${DEMO_SCENARIOS[scenarioKey].label}" as a private draft in PostgreSQL. Now click Run Hybrid Canon Check!`
      );
      setActiveTab("timeline");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRunCanonCheck() {
    setBusyAction("canon-check");
    setToast(null);
    try {
      const res = await fetch("/api/canon-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ worldId: bundle.world.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Canon check failed");
      if (data.bundle) setBundle(data.bundle);
      if (data.result) setLastRun(data.result);
      setActiveTab("linter");

      const total = data.result?.findings?.length ?? 0;
      if (total === 0) {
        showToast(
          "success",
          `Canon Verified! 0 contradictions found across ${bundle.events.length} events in ${data.result?.durationMs ?? 0}ms.`
        );
      } else {
        showToast(
          "info",
          `Detected ${total} contradiction${total === 1 ? "" : "s"} (${data.result.sqlCount} SQL + ${data.result.bedrockCount} Bedrock) in ${data.result.durationMs}ms.`
        );
      }
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleResolveFinding(
    finding: CanonCheck,
    action: "apply_suggested" | "mark_flashback" | "delete_event" | "dismiss"
  ) {
    setBusyAction(`resolve:${finding.id}:${action}`);
    setToast(null);
    try {
      const res = await fetch(`/api/canon-check/${finding.id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to apply fix");
      if (data.bundle) setBundle(data.bundle);
      showToast(
        "success",
        `${data.appliedSummary}. Re-run Canon Check to verify zero open contradictions.`
      );
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleResetDemo() {
    setBusyAction("reset");
    setToast(null);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reset failed");
      if (data.bundle) setBundle(data.bundle);
      setLastRun(null);
      showToast(
        "success",
        "Restored The Shattered Reach to clean seeded canon (0 contradictions)."
      );
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDraftSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draftTitle.trim() || !draftSummary.trim()) {
      showToast("error", "Please enter an event title and summary.");
      return;
    }

    setBusyAction("draft-submit");
    setToast(null);
    try {
      const yearNum = Number.parseInt(draftYear, 10);
      if (Number.isNaN(yearNum)) {
        throw new Error("Year must be a valid integer.");
      }

      if (mode === "demo") {
        const res = await fetch("/api/demo/world", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: draftTitle.trim(),
            year: yearNum,
            category: draftCategory,
            location_id: draftLocationId || null,
            summary: draftSummary.trim(),
            is_flashback: draftFlashback,
            participant_ids: draftParticipants,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to save draft");
        if (data.bundle) setBundle(data.bundle);
      } else if (onCreateCreatorEvent) {
        const updated = await onCreateCreatorEvent({
          title: draftTitle.trim(),
          year: yearNum,
          category: draftCategory,
          location_id: draftLocationId || null,
          summary: draftSummary.trim(),
          is_flashback: draftFlashback,
          is_published: draftPublished,
          participant_ids: draftParticipants,
        });
        if (updated) setBundle(updated);
      }

      setDraftTitle("");
      setDraftSummary("");
      setDraftParticipants([]);
      setDraftFlashback(false);
      showToast(
        "success",
        "Draft event saved to PostgreSQL 17. Click Run Hybrid Canon Check to lint it!"
      );
      setActiveTab("timeline");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleProseLint(e: React.FormEvent) {
    e.preventDefault();
    if (proseText.trim().length < 15) {
      showToast("error", "Paste at least a sentence (15+ characters) of story prose.");
      return;
    }

    setBusyAction("prose-lint");
    setToast(null);
    try {
      const res = await fetch("/api/prose-lint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          worldId: bundle.world.id,
          prose: proseText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to extract & lint scene");
      if (data.bundle) setBundle(data.bundle);
      if (data.result) setLastRun(data.result);
      setProseText("");
      setActiveTab("linter");

      const total = data.result?.findings?.length ?? 0;
      const ext = data.extracted;
      const locBit = ext?.locationName ? ` @ ${ext.locationName}` : "";
      const charBit =
        ext?.participantNames?.length > 0
          ? ` (${ext.participantNames.join(", ")})`
          : "";
      showToast(
        total > 0 ? "info" : "success",
        `Extracted ${bundle.world.era_label} ${ext?.year}${locBit}${charBit} into PostgreSQL → Detected ${total} contradiction${total === 1 ? "" : "s"} (${data.result.sqlCount} SQL + ${data.result.bedrockCount} Bedrock).`
      );
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  }

  function toggleParticipant(id: string) {
    setDraftParticipants((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  const tabs: Array<{ id: TabId; label: string; count?: number }> = [
    { id: "linter", label: "Canon Linter", count: openChecks.length },
    { id: "timeline", label: "Timeline", count: bundle.events.length },
    { id: "graph", label: "Relationship Graph", count: bundle.relationships.length },
    { id: "codex", label: "Codex", count: bundle.characters.length },
    { id: "draft", label: "Prose & Draft" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      {/* World Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-amber-300">
              {mode === "demo" ? "PUBLIC JUDGE SANDBOX · NO LOGIN" : "CREATOR STUDIO · RLS PROTECTED"}
            </span>
            <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 text-zinc-400">
              {bundle.factions.length} Factions · {bundle.characters.length} Characters ·{" "}
              {bundle.events.length} Events
            </span>
            {draftEvents.length > 0 && (
              <span className="rounded-full border border-purple-500/30 bg-purple-500/10 px-2.5 py-0.5 text-purple-300">
                {draftEvents.length} Private Draft{draftEvents.length === 1 ? "" : "s"}
              </span>
            )}
          </div>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-bold tracking-tight text-zinc-100">
            {bundle.world.name}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-zinc-400">
            {bundle.world.summary || bundle.world.tagline}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {bundle.world.is_published && (
            <Link
              href={`/world/${bundle.world.slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-amber-500/50 hover:text-amber-200 transition"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Public Wiki (SSR)
              <ExternalLink className="h-3 w-3 opacity-60" />
            </Link>
          )}
          <button
            type="button"
            onClick={handleRunCanonCheck}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-zinc-950 shadow-lg shadow-amber-500/20 hover:bg-amber-400 disabled:opacity-60 transition cursor-pointer"
          >
            {busyAction === "canon-check" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <SearchCheck className="h-4 w-4" />
            )}
            Run Hybrid Canon Check
          </button>
        </div>
      </div>

      {/* Guided Judge Demo Bar */}
      {mode === "demo" && (
        <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-zinc-900/90 to-zinc-950 p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                3-Step Live Judge Loop (PostgreSQL 17 RPC + Amazon Bedrock Converse)
              </div>
              <p className="text-sm text-zinc-300">
                <strong className="text-zinc-100">1.</strong> Inject a conflicting draft event into Postgres →{" "}
                <strong className="text-zinc-100">2.</strong> Click{" "}
                <span className="text-amber-300 font-medium">Run Hybrid Canon Check</span> →{" "}
                <strong className="text-zinc-100">3.</strong> Apply a 1-click fix and verify canon passes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleInjectScenario("ashfield_paradox")}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/15 px-3.5 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/25 disabled:opacity-50 transition cursor-pointer"
              >
                {busyAction === "inject:ashfield_paradox" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Flame className="h-3.5 w-3.5 text-red-400" />
                )}
                Inject Contradiction #1: Ashfield Paradox
              </button>

              <button
                type="button"
                onClick={() => handleInjectScenario("khazara_banquet")}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/15 px-3.5 py-2 text-xs font-semibold text-orange-200 hover:bg-orange-500/25 disabled:opacity-50 transition cursor-pointer"
              >
                {busyAction === "inject:khazara_banquet" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-orange-400" />
                )}
                Inject #2: Ruined Khazara Banquet
              </button>

              <button
                type="button"
                onClick={handleResetDemo}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-50 transition cursor-pointer"
              >
                {busyAction === "reset" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                Reset World
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            toast.type === "error"
              ? "border-red-500/40 bg-red-500/10 text-red-200"
              : toast.type === "success"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                : "border-amber-500/40 bg-amber-500/10 text-amber-100"
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs opacity-70 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Hybrid Telemetry Strip */}
      {lastRun && (
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-400">
              <Database className="h-3.5 w-3.5 text-sky-400" />
              PostgreSQL 17 SQL RPC
            </div>
            <div className="mt-1 text-xl font-bold text-zinc-100">
              {lastRun.sqlCount} <span className="text-xs font-normal text-zinc-400">deterministic</span>
            </div>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-400">
              <Cpu className="h-3.5 w-3.5 text-amber-400" />
              Bedrock Converse Tool Call
            </div>
            <div className="mt-1 text-xl font-bold text-zinc-100">
              {lastRun.bedrockCount}{" "}
              <span className="text-xs font-normal text-zinc-400">
                {lastRun.bedrockStatus === "ok"
                  ? "narrative"
                  : lastRun.bedrockStatus === "skipped_unconfigured"
                    ? "(SQL-only: AWS creds pending)"
                    : "(Bedrock fallback)"}
              </span>
            </div>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
            <div className="text-[11px] font-mono text-zinc-400">Foundation Model</div>
            <div className="mt-1 truncate font-mono text-xs text-amber-300 pt-1">
              {lastRun.modelUsed}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-400">
              <Clock className="h-3.5 w-3.5 text-emerald-400" />
              Total Hybrid Latency
            </div>
            <div className="mt-1 text-xl font-bold text-zinc-100">
              {lastRun.durationMs} <span className="text-xs font-normal text-zinc-400">ms</span>
            </div>
          </div>
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="border-b border-zinc-800 flex flex-wrap gap-1">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition cursor-pointer ${
                isActive
                  ? "border-amber-400 text-amber-300"
                  : "border-transparent text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {tab.label}
              {typeof tab.count === "number" && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-mono ${
                    tab.id === "linter" && tab.count > 0
                      ? "bg-red-500/20 text-red-300"
                      : "bg-zinc-800 text-zinc-400"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: CANON LINTER */}
      {activeTab === "linter" && (
        <div className="space-y-5">
          {openChecks.length === 0 ? (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-8 text-center">
              <ShieldCheck className="mx-auto h-10 w-10 text-emerald-400" />
              <h2 className="mt-3 font-serif text-2xl font-semibold text-zinc-100">
                Canon Continuity Verified
              </h2>
              <p className="mx-auto mt-1 max-w-xl text-sm text-zinc-400">
                No open contradictions detected across {bundle.events.length} events and{" "}
                {bundle.characters.length} characters.
                {mode === "demo"
                  ? ' Click "Inject Contradiction #1" above and run Canon Check to watch the Hybrid SQL + Bedrock engine catch timeline & oath violations.'
                  : " Draft a new event or click Run Hybrid Canon Check anytime."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {openChecks.map((finding) => {
                const isSql = finding.source === "sql_deterministic";
                const isCritical = finding.severity === "critical";
                return (
                  <div
                    key={finding.id}
                    className={`rounded-2xl border p-5 ${
                      isCritical
                        ? "border-red-500/40 bg-red-950/20"
                        : "border-amber-500/40 bg-amber-950/15"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-mono uppercase ${
                            isCritical
                              ? "bg-red-500/20 text-red-300 border border-red-500/40"
                              : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                          }`}
                        >
                          <ShieldAlert className="h-3 w-3" />
                          {finding.severity} · {finding.contradiction_type.replaceAll("_", " ")}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-mono ${
                            isSql
                              ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                              : "bg-purple-500/15 text-purple-300 border border-purple-500/30"
                          }`}
                        >
                          {isSql ? (
                            <Database className="h-3 w-3" />
                          ) : (
                            <Cpu className="h-3 w-3" />
                          )}
                          {isSql ? "Layer 1: PostgreSQL 17 SQL RPC" : `Layer 2: Amazon Bedrock (${finding.model_id})`}
                        </span>
                      </div>
                    </div>

                    <h3 className="mt-3 font-serif text-xl font-semibold text-zinc-100">
                      {finding.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-zinc-300 leading-relaxed">
                      {finding.explanation}
                    </p>

                    {finding.evidence && (
                      <div className="mt-3 rounded-lg border border-zinc-800 bg-zinc-950/80 px-3 py-2 font-mono text-xs text-zinc-400">
                        Evidence: {finding.evidence}
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {finding.suggested_fix_action !== "dismiss" && (
                        <button
                          type="button"
                          onClick={() =>
                            handleResolveFinding(finding, "apply_suggested")
                          }
                          disabled={busyAction !== null}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 transition cursor-pointer"
                        >
                          {busyAction === `resolve:${finding.id}:apply_suggested` ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Wrench className="h-3.5 w-3.5" />
                          )}
                          {finding.suggested_fix_label}
                        </button>
                      )}

                      {finding.event_id &&
                        finding.suggested_fix_action !== "mark_flashback" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleResolveFinding(finding, "mark_flashback")
                            }
                            disabled={busyAction !== null}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-amber-500/50 disabled:opacity-50 transition cursor-pointer"
                          >
                            <History className="h-3.5 w-3.5" />
                            Mark Event as Flashback
                          </button>
                        )}

                      {finding.event_id && (
                        <button
                          type="button"
                          onClick={() =>
                            handleResolveFinding(finding, "delete_event")
                          }
                          disabled={busyAction !== null}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-50 transition cursor-pointer"
                        >
                          Delete Draft Event
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleResolveFinding(finding, "dismiss")}
                        disabled={busyAction !== null}
                        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {resolvedChecks.length > 0 && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-4">
              <div className="text-xs font-mono uppercase tracking-wider text-zinc-500 mb-3">
                Resolved &amp; Dismissed Findings ({resolvedChecks.length})
              </div>
              <div className="space-y-2">
                {resolvedChecks.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800/70 bg-zinc-950/50 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 text-zinc-400">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      <span className="line-through">{item.title}</span>
                    </div>
                    <span className="font-mono text-[10px] uppercase text-emerald-400">
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TIMELINE */}
      {activeTab === "timeline" && (
        <div className="relative space-y-4 pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-zinc-800">
          {bundle.events.map((event) => {
            const loc = event.location_id
              ? locationById.get(event.location_id)
              : null;
            const eventParts = bundle.participants.filter(
              (p) => p.event_id === event.id
            );
            const hasOpenIssue = openChecks.some((c) => c.event_id === event.id);

            return (
              <div
                key={event.id}
                className={`relative rounded-xl border p-5 transition ${
                  hasOpenIssue
                    ? "border-red-500/50 bg-red-950/15"
                    : !event.is_published
                      ? "border-purple-500/35 bg-purple-950/10"
                      : "border-zinc-800 bg-zinc-900/40"
                }`}
              >
                <span
                  className={`absolute -left-[22px] top-6 h-3 w-3 rounded-full border-2 border-[#0a0c10] ${
                    hasOpenIssue
                      ? "bg-red-500"
                      : !event.is_published
                        ? "bg-purple-400"
                        : "bg-amber-400"
                  }`}
                />

                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 font-bold text-amber-300">
                        {bundle.world.era_label} {event.year}
                      </span>
                      <span className="text-zinc-400">{event.category}</span>
                      {event.is_flashback && (
                        <span className="rounded bg-sky-500/15 px-2 py-0.5 text-sky-300">
                          Flashback
                        </span>
                      )}
                      {event.is_published ? (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                          <Eye className="h-3 w-3" /> Published Canon
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-purple-500/15 px-2 py-0.5 text-purple-300">
                          <EyeOff className="h-3 w-3" /> Private Draft (Hidden from Wiki)
                        </span>
                      )}
                      {hasOpenIssue && (
                        <span className="rounded bg-red-500/20 px-2 py-0.5 text-red-300 font-semibold">
                          Contradiction Flagged
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2 font-serif text-xl font-semibold text-zinc-100">
                      {event.title}
                    </h3>
                  </div>

                  {mode === "creator" && onTogglePublishEvent && (
                    <button
                      type="button"
                      onClick={() =>
                        onTogglePublishEvent(event.id, !event.is_published)
                      }
                      className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs text-zinc-300 hover:border-amber-500/40 cursor-pointer"
                    >
                      {event.is_published ? "Move to Draft" : "Publish to Wiki"}
                    </button>
                  )}
                </div>

                <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                  {event.summary}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  {loc && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950/70 px-2.5 py-1 text-zinc-300">
                      <MapPin className="h-3 w-3 text-amber-400" />
                      {loc.name}
                      {loc.destroyed_year !== null && (
                        <span className="font-mono text-[10px] text-red-400">
                          (Ruined {bundle.world.era_label} {loc.destroyed_year})
                        </span>
                      )}
                    </span>
                  )}

                  {eventParts.map((part) => {
                    const char = charById.get(part.character_id);
                    if (!char) return null;
                    const posthumous =
                      !event.is_flashback &&
                      char.death_year !== null &&
                      event.year > char.death_year;
                    return (
                      <span
                        key={part.id}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 ${
                          posthumous
                            ? "border-red-500/40 bg-red-500/15 text-red-200"
                            : "border-zinc-800 bg-zinc-950/70 text-zinc-300"
                        }`}
                      >
                        <Users className="h-3 w-3 opacity-70" />
                        {char.name}
                        <span className="text-[10px] text-zinc-400">
                          · {part.role}
                        </span>
                        {char.death_year !== null && (
                          <span className="font-mono text-[10px] text-red-400">
                            (✝ {char.death_year})
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: RELATIONSHIP GRAPH */}
      {activeTab === "graph" && (
        <WorldGraph
          characters={bundle.characters}
          factions={bundle.factions}
          relationships={bundle.relationships}
          eraLabel={bundle.world.era_label}
          openChecks={openChecks}
          participants={bundle.participants}
          onInspectConflicts={() => setActiveTab("linter")}
        />
      )}

      {/* TAB 4: CODEX */}
      {activeTab === "codex" && (
        <div className="space-y-8">
          <section>
            <h2 className="mb-3 flex items-center gap-2 font-serif text-2xl font-semibold text-zinc-100">
              <GitBranch className="h-5 w-5 text-amber-400" />
              Factions ({bundle.factions.length})
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              {bundle.factions.map((f) => (
                <div
                  key={f.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: f.color }}
                    />
                    <span className="font-mono text-[11px] text-zinc-400">
                      Est. {bundle.world.era_label} {f.founded_year ?? "?"}
                    </span>
                  </div>
                  <h3 className="mt-2 font-serif text-xl font-semibold text-zinc-100">
                    {f.name}
                  </h3>
                  <p className="text-xs italic text-amber-300/80">
                    &ldquo;{f.motto}&rdquo;
                  </p>
                  <p className="mt-2 text-xs text-zinc-400 leading-relaxed">
                    {f.description}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="mb-3 flex items-center gap-2 font-serif text-2xl font-semibold text-zinc-100">
              <Users className="h-5 w-5 text-amber-400" />
              Characters ({bundle.characters.length})
            </h2>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {bundle.characters.map((c) => {
                const faction = c.faction_id ? factionById.get(c.faction_id) : null;
                return (
                  <div
                    key={c.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span style={{ color: faction?.color ?? "#a1a1aa" }}>
                          {faction?.name ?? "Independent"}
                        </span>
                        <span
                          className={
                            c.death_year ? "text-red-400" : "text-emerald-400"
                          }
                        >
                          {c.birth_year ?? "?"}–{c.death_year ?? "Alive"}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-serif text-lg font-semibold text-zinc-100">
                        {c.name}
                      </h3>
                      <p className="text-xs text-amber-300/80">{c.title}</p>
                      <p className="mt-2 text-xs text-zinc-400 leading-relaxed">
                        {c.bio}
                      </p>
                    </div>
                    {c.traits && (
                      <div className="rounded bg-zinc-950/70 px-2.5 py-1.5 text-[11px] text-zinc-400 border border-zinc-800/70">
                        {c.traits}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="mb-3 flex items-center gap-2 font-serif text-2xl font-semibold text-zinc-100">
              <MapPin className="h-5 w-5 text-amber-400" />
              Locations ({bundle.locations.length})
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              {bundle.locations.map((l) => {
                const faction = l.controlling_faction_id
                  ? factionById.get(l.controlling_faction_id)
                  : null;
                return (
                  <div
                    key={l.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-zinc-400">{l.region}</span>
                      <span
                        className={
                          l.destroyed_year ? "text-red-400" : "text-emerald-400"
                        }
                      >
                        {l.destroyed_year
                          ? `Destroyed ${bundle.world.era_label} ${l.destroyed_year}`
                          : l.status}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-serif text-lg font-semibold text-zinc-100">
                      {l.name}
                    </h3>
                    {faction && (
                      <p className="text-xs text-zinc-400">
                        Held by <span style={{ color: faction.color }}>{faction.name}</span>
                      </p>
                    )}
                    <p className="mt-2 text-xs text-zinc-400 leading-relaxed">
                      {l.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: PROSE SCENE LINTER & STRUCTURED DRAFT */}
      {activeTab === "draft" && (
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          {/* Prose-to-PostgreSQL Scene Extractor & Linter */}
          <form
            onSubmit={handleProseLint}
            className="rounded-2xl border border-amber-500/30 bg-gradient-to-b from-amber-500/10 via-zinc-900/70 to-zinc-900/50 p-6 space-y-5"
          >
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-mono uppercase tracking-wider text-amber-300">
                <Sparkles className="h-3 w-3" />
                Prose → PostgreSQL → Hybrid Linter
              </div>
              <h2 className="mt-2 font-serif text-2xl font-semibold text-zinc-100">
                Lint a Story Scene (Paste Prose)
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Write naturally like a novelist. LoreKeeper extracts the year, location, and
                canonical characters into a private PostgreSQL draft and immediately runs the
                Hybrid SQL + Bedrock Canon Check.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Chapter / Scene Passage
                </label>
                {mode === "demo" && (
                  <button
                    type="button"
                    onClick={() => setProseText(SAMPLE_PROSE)}
                    className="text-[11px] font-mono text-amber-300 hover:underline cursor-pointer"
                  >
                    Load Triple-Contradiction Sample
                  </button>
                )}
              </div>
              <textarea
                required
                rows={7}
                value={proseText}
                onChange={(e) => setProseText(e.target.value)}
                placeholder={`e.g., "In ${bundle.world.era_label} 406, Lord Varyn Solis raised a silver chalice inside the intact marble halls of the Citadel of Khazara..."`}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950/90 px-3.5 py-3 text-sm leading-relaxed text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-[11px] text-zinc-400 space-y-1">
              <div className="font-mono text-zinc-300">What happens in 1 click:</div>
              <div>1. Extracts year, location &amp; character UUIDs (Bedrock Tool Calling + deterministic fallback)</div>
              <div>2. Saves as a private draft (<code className="text-purple-300">is_published = false</code>, hidden on Public Wiki via RLS)</div>
              <div>3. Runs Layer 1 SQL RPC + Layer 2 Bedrock Linter and flags conflicts on the Graph</div>
            </div>

            <button
              type="submit"
              disabled={busyAction !== null}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-amber-500/20 hover:bg-amber-400 disabled:opacity-50 transition cursor-pointer"
            >
              {busyAction === "prose-lint" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <SearchCheck className="h-4 w-4" />
              )}
              Extract Entities &amp; Run Hybrid Canon Check
            </button>
          </form>

          {/* Structured Manual Event Form */}
          <form
            onSubmit={handleDraftSubmit}
            className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 space-y-5"
          >
            <div>
              <h2 className="font-serif text-2xl font-semibold text-zinc-100">
                Structured Lore Event Form
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Or manually specify exact relational fields, flashback flags, and participants.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-[1fr_130px]">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Event Title
                </label>
                <input
                  type="text"
                  required
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="e.g., Ambush at Solis Gate"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Year ({bundle.world.era_label})
                </label>
                <input
                  type="number"
                  required
                  value={draftYear}
                  onChange={(e) => setDraftYear(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Location
                </label>
                <select
                  value={draftLocationId}
                  onChange={(e) => setDraftLocationId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                >
                  <option value="">No specific location</option>
                  {bundle.locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                      {l.destroyed_year ? ` (Ruined ${l.destroyed_year})` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Category
                </label>
                <select
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                >
                  <option value="Battle">Battle</option>
                  <option value="Diplomatic">Diplomatic</option>
                  <option value="Political">Political</option>
                  <option value="Cultural">Cultural</option>
                  <option value="Industrial">Industrial</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Participants
              </label>
              <div className="flex flex-wrap gap-2">
                {bundle.characters.map((c) => {
                  const selected = draftParticipants.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleParticipant(c.id)}
                      className={`rounded-lg border px-2.5 py-1 text-xs transition cursor-pointer ${
                        selected
                          ? "border-amber-500 bg-amber-500/20 text-amber-200"
                          : "border-zinc-700 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {c.name}
                      {c.death_year ? ` (✝${c.death_year})` : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Narrative Summary
              </label>
              <textarea
                required
                rows={4}
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                placeholder="Describe what happens in this scene..."
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs text-zinc-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftFlashback}
                  onChange={(e) => setDraftFlashback(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-950"
                />
                Mark as Flashback (exempts lifespan check)
              </label>

              {mode === "creator" && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftPublished}
                    onChange={(e) => setDraftPublished(e.target.checked)}
                    className="rounded border-zinc-700 bg-zinc-950"
                  />
                  Publish immediately to Public Wiki (RLS)
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={busyAction !== null}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-100 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50 transition cursor-pointer"
            >
              {busyAction === "draft-submit" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Save Draft Event to PostgreSQL
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
