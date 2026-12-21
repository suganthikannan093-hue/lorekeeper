"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Flame,
  GitBranch,
  History,
  Loader2,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  SearchCheck,
  BookmarkCheck,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
  Users,
  Wrench,
} from "lucide-react";
import type {
  CanonCheck,
  CanonLinterRunResult,
  CanonRuleType,
  ExceptionReason,
  LoreEvent,
  WorldBundle,
} from "@/lib/types";
import {
  BEDROCK_SKIPPED_MESSAGE,
  EXCEPTION_REASON_LABELS,
  getCanonRuleId,
} from "@/lib/canon-schema";
import {
  COMMON_EVENT_TAGS,
  DEMO_SCENARIOS,
  DEMO_SESSION_HEADER,
  isSeededDemoEventId,
} from "@/lib/demo-scenarios";
import { WorldGraph } from "./WorldGraph";
import { DEFAULT_DEMO_PROSE, ProseFrontDoor } from "./ProseFrontDoor";
import { syncProseAfterFix } from "@/lib/prose-extract";
import { CustomRulesPanel } from "./CustomRulesPanel";
import { WorldImportModal } from "./WorldImportModal";

type TabId = "linter" | "timeline" | "graph" | "codex" | "draft";

// sessionStorage (not localStorage): a judge revisiting /demo in a new tab or a later
// browser session starts on spotless seeded canon, while refreshes in the same tab
// keep the isolated sandbox session intact.
const DEMO_SESSION_STORAGE_KEY = "lorekeeper_demo_session_id";

function getOrCreateDemoSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? "demo_" + crypto.randomUUID().replaceAll("-", "").slice(0, 20)
        : "demo_" + Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
    window.sessionStorage.setItem(DEMO_SESSION_STORAGE_KEY, generated);
    return generated;
  } catch {
    return "demo_" + Math.random().toString(36).slice(2, 14);
  }
}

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
  const [hasUncheckedChanges, setHasUncheckedChanges] = useState<boolean>(
    () =>
      initialBundle.events.some((e) => !e.is_published) &&
      initialBundle.canonChecks.filter((c) => c.status === "open").length === 0
  );

  // Isolated demo session ID (prevents concurrent judges from clobbering each other)
  const demoSessionIdRef = useRef<string>("");
  const [demoSessionId, setDemoSessionId] = useState<string>("");

  // Live RLS Public Reader Wiki preview state (fetched via anon client with is_published = true)
  const [publicEvents, setPublicEvents] = useState<LoreEvent[]>(() =>
    initialBundle.events.filter((e) => e.is_published)
  );
  const [rlsRefreshing, setRlsRefreshing] = useState(false);

  // Collapsible "Inspect Nova Converse Tool Schema" drawer
  const [showPayloadDrawer, setShowPayloadDrawer] = useState(false);

  // Inline Live Sandbox Editor state (/demo unscripted proof)
  const [selectedSandboxId, setSelectedSandboxId] = useState<string>("");
  const [sandboxEdits, setSandboxEdits] = useState<
    Record<
      string,
      {
        year?: string;
        location_id?: string;
        event_tags?: string[];
        is_flashback?: boolean;
      }
    >
  >({});
  const [sandboxCustomTag, setSandboxCustomTag] = useState<string>("");

  // Intentional Narrative Exception inline picker state
  const [exceptionTargetId, setExceptionTargetId] = useState<string | null>(null);
  const [exceptionReason, setExceptionReason] =
    useState<ExceptionReason>("ghost_resurrection");
  const [exceptionNote, setExceptionNote] = useState<string>("");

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
  const [lastProseEventId, setLastProseEventId] = useState<string | null>(null);
  const [frontDoorProse, setFrontDoorProse] = useState<string>(DEFAULT_DEMO_PROSE);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const SAMPLE_PROSE =
    "In Year 406, Lord Varyn Solis raised a silver chalice inside the intact marble halls of the Citadel of Khazara, warmly toasting General Kaelen Thorne's victory while Elder Mira Oakhaven directed Verdant Veil siege cannons to shell the ridge.";

  const buildHeaders = useCallback(
    (includeJson = true): Record<string, string> => {
      const headers: Record<string, string> = {};
      if (includeJson) headers["Content-Type"] = "application/json";
      if (mode === "demo") {
        const sid = demoSessionIdRef.current || getOrCreateDemoSessionId();
        if (sid) {
          demoSessionIdRef.current = sid;
          headers[DEMO_SESSION_HEADER] = sid;
        }
      }
      return headers;
    },
    [mode]
  );

  const refreshPublicRlsPreview = useCallback(async () => {
    if (mode !== "demo") return;
    setRlsRefreshing(true);
    try {
      const res = await fetch("/api/demo/world?view=public", {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        if (data.bundle?.events) {
          setPublicEvents(data.bundle.events as LoreEvent[]);
        }
      }
    } catch {
      // Keep last known public preview on transient error
    } finally {
      setRlsRefreshing(false);
    }
  }, [mode]);

  // On mount in /demo, initialize per-browser demo_session_id and load isolated sandbox
  useEffect(() => {
    if (mode !== "demo") return;
    const sid = getOrCreateDemoSessionId();
    demoSessionIdRef.current = sid;

    let cancelled = false;
    (async () => {
      try {
        if (!cancelled) setDemoSessionId(sid);
        const res = await fetch("/api/demo/world", {
          headers: { [DEMO_SESSION_HEADER]: sid },
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (data.bundle && !cancelled) {
          const nextBundle = data.bundle as WorldBundle;
          setBundle(nextBundle);
          const hasDrafts = nextBundle.events.some((e) => !e.is_published);
          const openCount = nextBundle.canonChecks.filter(
            (c) => c.status === "open"
          ).length;
          setHasUncheckedChanges(hasDrafts && openCount === 0);
        }
      } catch {
        // SSR initialBundle remains usable
      }
      if (!cancelled) {
        await refreshPublicRlsPreview();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mode, refreshPublicRlsPreview]);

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
  const exceptionChecks = useMemo(
    () =>
      bundle.canonChecks.filter(
        (c) =>
          c.status === "exception" ||
          (c.status === "dismissed" &&
            Boolean(c.suggested_fix_payload?.exception_reason))
      ),
    [bundle.canonChecks]
  );
  const resolvedChecks = useMemo(
    () =>
      bundle.canonChecks.filter(
        (c) =>
          c.status !== "open" &&
          c.status !== "exception" &&
          !(
            c.status === "dismissed" &&
            Boolean(c.suggested_fix_payload?.exception_reason)
          )
      ),
    [bundle.canonChecks]
  );
  const draftEvents = useMemo(
    () => bundle.events.filter((e) => !e.is_published),
    [bundle.events]
  );
  const editableDemoDrafts = useMemo(
    () => draftEvents.filter((e) => !isSeededDemoEventId(e.id)),
    [draftEvents]
  );
  const eventById = useMemo(
    () => new Map(bundle.events.map((e) => [e.id, e])),
    [bundle.events]
  );

  const activeSandboxEvent = useMemo(() => {
    if (editableDemoDrafts.length === 0) return null;
    return (
      editableDemoDrafts.find((e) => e.id === selectedSandboxId) ??
      editableDemoDrafts[editableDemoDrafts.length - 1]
    );
  }, [editableDemoDrafts, selectedSandboxId]);

  const sandboxEventId = activeSandboxEvent?.id ?? "";
  const activeSandboxEdit = sandboxEventId ? sandboxEdits[sandboxEventId] : undefined;
  const sandboxYear =
    activeSandboxEdit?.year ??
    (activeSandboxEvent ? String(activeSandboxEvent.year) : "405");
  const sandboxLocationId =
    activeSandboxEdit?.location_id ?? (activeSandboxEvent?.location_id ?? "");
  const sandboxTags =
    activeSandboxEdit?.event_tags ??
    (Array.isArray(activeSandboxEvent?.event_tags)
      ? activeSandboxEvent.event_tags
      : []);
  const sandboxFlashback =
    activeSandboxEdit?.is_flashback ?? Boolean(activeSandboxEvent?.is_flashback);

  function updateActiveSandboxField(
    patch: Partial<{
      year: string;
      location_id: string;
      event_tags: string[];
      is_flashback: boolean;
    }>
  ) {
    if (!sandboxEventId) return;
    setSandboxEdits((prev) => ({
      ...prev,
      [sandboxEventId]: {
        ...(prev[sandboxEventId] ?? {}),
        ...patch,
      },
    }));
  }
  const publishedEvents = useMemo(
    () => bundle.events.filter((e) => e.is_published),
    [bundle.events]
  );

  const isBedrockDegraded = Boolean(lastRun && lastRun.bedrockStatus !== "ok");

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
        headers: buildHeaders(true),
        body: JSON.stringify({ scenario: scenarioKey }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to inject contradiction");
      if (data.bundle) setBundle(data.bundle);
      setHasUncheckedChanges(true);
      await refreshPublicRlsPreview();
      showToast(
        "info",
        data.alreadyInjected
          ? "Scenario draft is already in your isolated sandbox — click Check Canon!"
          : `Injected "${DEMO_SCENARIOS[scenarioKey].label}" as a private draft (hidden from Public Wiki via PostgreSQL RLS). Now click Check Canon!`
      );
      setActiveTab("linter");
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
        headers: buildHeaders(true),
        body: JSON.stringify({ worldId: bundle.world.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Canon check failed");
      if (data.bundle) setBundle(data.bundle);
      if (data.result) setLastRun(data.result);
      setHasUncheckedChanges(false);
      setActiveTab("linter");

      const run = data.result as CanonLinterRunResult | undefined;
      const total = run?.findings?.length ?? 0;
      if (total === 0 && run?.bedrockStatus === "ok") {
        showToast(
          "success",
          `Canon Verified! 0 contradictions across ${bundle.events.length} events (SQL: ${run.sqlLatencyMs}ms · Nova: ${run.bedrockLatencyMs}ms).`
        );
      } else if (total === 0) {
        showToast(
          "info",
          `Deterministic PostgreSQL 17 checks passed in ${run?.sqlLatencyMs ?? 0}ms ($0 LLM tokens). ${BEDROCK_SKIPPED_MESSAGE}`
        );
      } else if (run?.bedrockStatus === "ok") {
        showToast(
          "info",
          `Detected ${total} contradiction${total === 1 ? "" : "s"} (PostgreSQL 17 SQL: ${run.sqlCount} in ${run.sqlLatencyMs}ms · Nova: ${run.bedrockCount} in ${run.bedrockLatencyMs}ms).`
        );
      } else {
        showToast(
          "info",
          `Detected ${total} contradiction${total === 1 ? "" : "s"} in PostgreSQL 17 SQL (${run?.sqlLatencyMs ?? 0}ms, $0 LLM tokens). Deep prose review skipped.`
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
    action:
      | "apply_suggested"
      | "mark_flashback"
      | "remove_event_tag"
      | "delete_event"
      | "dismiss"
  ) {
    setBusyAction(`resolve:${finding.id}:${action}`);
    setToast(null);
    try {
      const res = await fetch(`/api/canon-check/${finding.id}/resolve`, {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to apply fix");
      if (data.bundle) setBundle(data.bundle);
      // Keep the prose front door in sync so recompiling prose never reintroduces a fixed bug
      const resolvedAction =
        action === "apply_suggested" ? finding.suggested_fix_action : action;
      if (
        resolvedAction === "move_event_year" &&
        typeof finding.suggested_fix_payload?.new_year === "number"
      ) {
        setFrontDoorProse((prev) =>
          syncProseAfterFix(prev, {
            eraLabel: bundle.world.era_label,
            newYear: finding.suggested_fix_payload?.new_year ?? null,
          })
        );
      } else if (
        resolvedAction === "remove_event_tag" &&
        finding.suggested_fix_payload?.remove_tag
      ) {
        setFrontDoorProse((prev) =>
          syncProseAfterFix(prev, {
            removedTag: finding.suggested_fix_payload?.remove_tag ?? null,
          })
        );
      } else if (resolvedAction === "mark_flashback") {
        setFrontDoorProse((prev) =>
          syncProseAfterFix(prev, { markFlashback: true })
        );
      }
      await refreshPublicRlsPreview();
      // Automatically recompile canon so counts and diagnostics refresh immediately
      const recheckRes = await fetch("/api/canon-check", {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify({ worldId: bundle.world.id }),
      });
      const recheckData = await recheckRes.json().catch(() => null);
      if (recheckRes.ok && recheckData) {
        if (recheckData.bundle) setBundle(recheckData.bundle);
        if (recheckData.result) setLastRun(recheckData.result);
        setHasUncheckedChanges(false);
        const remaining = recheckData.result?.findings?.length ?? 0;
        showToast(
          "success",
          `${data.appliedSummary} — Canon recompiled automatically (${remaining} open error${remaining === 1 ? "" : "s"} remaining).`
        );
      } else {
        setHasUncheckedChanges(true);
        showToast("success", `${data.appliedSummary}.`);
      }
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRecordException(finding: CanonCheck) {
    setBusyAction(`exception:${finding.id}`);
    setToast(null);
    try {
      const res = await fetch(`/api/canon-check/${finding.id}/resolve`, {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify({
          action: "mark_exception",
          exceptionReason,
          exceptionNote: exceptionNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record exception");
      if (data.bundle) setBundle(data.bundle);
      setExceptionTargetId(null);
      setExceptionNote("");
      const recheckRes = await fetch("/api/canon-check", {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify({ worldId: bundle.world.id }),
      });
      const recheckData = await recheckRes.json().catch(() => null);
      if (recheckRes.ok && recheckData) {
        if (recheckData.bundle) setBundle(recheckData.bundle);
        if (recheckData.result) setLastRun(recheckData.result);
        setHasUncheckedChanges(false);
        const remaining = recheckData.result?.findings?.length ?? 0;
        showToast(
          "success",
          `${data.appliedSummary} — Canon recompiled (${remaining} open error${remaining === 1 ? "" : "s"} remaining).`
        );
      } else {
        showToast(
          "success",
          `${data.appliedSummary}. LoreKeeper will honor this creative choice on future Canon Checks.`
        );
      }
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSaveSandboxDraft(runCheckAfter = true) {
    if (!sandboxEventId) return;
    const parsedYear = Number.parseInt(sandboxYear, 10);
    if (Number.isNaN(parsedYear) || parsedYear < 1 || parsedYear > 9999) {
      showToast("error", "Enter a valid numeric year between 1 and 9999.");
      return;
    }

    setBusyAction("sandbox-save");
    setToast(null);
    try {
      const res = await fetch(`/api/demo/event/${sandboxEventId}`, {
        method: "PATCH",
        headers: buildHeaders(true),
        body: JSON.stringify({
          year: parsedYear,
          location_id: sandboxLocationId || null,
          event_tags: sandboxTags,
          is_flashback: sandboxFlashback,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update draft");
      if (data.bundle) setBundle(data.bundle);
      if (!lastProseEventId || sandboxEventId === lastProseEventId) {
        const prevTags = Array.isArray(activeSandboxEvent?.event_tags)
          ? activeSandboxEvent.event_tags
          : [];
        const removedTags = prevTags.filter((t) => !sandboxTags.includes(t));
        setFrontDoorProse((prev) => {
          let synced = syncProseAfterFix(prev, {
            eraLabel: bundle.world.era_label,
            newYear: parsedYear,
            markFlashback: sandboxFlashback,
          });
          for (const rt of removedTags) {
            synced = syncProseAfterFix(synced, { removedTag: rt });
          }
          return synced;
        });
      }
      setHasUncheckedChanges(true);
      await refreshPublicRlsPreview();

      if (runCheckAfter) {
        const checkRes = await fetch("/api/canon-check", {
          method: "POST",
          headers: buildHeaders(true),
          body: JSON.stringify({ worldId: bundle.world.id }),
        });
        const checkData = await checkRes.json();
        if (!checkRes.ok) throw new Error(checkData.error || "Canon check failed");
        if (checkData.bundle) setBundle(checkData.bundle);
        if (checkData.result) setLastRun(checkData.result);
        setHasUncheckedChanges(false);
        setActiveTab("linter");
        const run = checkData.result as CanonLinterRunResult | undefined;
        showToast(
          "info",
          `Updated draft (Year ${parsedYear}, tags: ${sandboxTags.length ? sandboxTags.join(", ") : "none"}) and re-ran PostgreSQL 17 SQL in ${run?.sqlLatencyMs ?? 0}ms → ${run?.sqlCount ?? 0} deterministic finding${(run?.sqlCount ?? 0) === 1 ? "" : "s"}.`
        );
      } else {
        showToast("success", "Draft updated in your isolated sandbox.");
      }
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  }

  function toggleSandboxTag(tag: string) {
    const normalized = tag.trim().toLowerCase();
    if (!normalized || !sandboxEventId) return;
    const next = sandboxTags.includes(normalized)
      ? sandboxTags.filter((t) => t !== normalized)
      : [...sandboxTags, normalized];
    updateActiveSandboxField({ event_tags: next });
  }

  async function handleResetDemo() {
    setBusyAction("reset");
    setToast(null);
    try {
      const res = await fetch("/api/demo/reset", {
        method: "POST",
        headers: buildHeaders(false),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reset failed");
      if (data.bundle) setBundle(data.bundle);
      setLastRun(null);
      setLastProseEventId(null);
      setFrontDoorProse(DEFAULT_DEMO_PROSE);
      setHasUncheckedChanges(false);
      await refreshPublicRlsPreview();
      showToast(
        "success",
        "Restored your isolated sandbox to clean seeded canon (6 published events, 0 drafts)."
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
          headers: buildHeaders(true),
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
        await refreshPublicRlsPreview();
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
      setHasUncheckedChanges(true);
      showToast(
        "success",
        "Draft event saved to PostgreSQL 17. Click Check Canon to lint it!"
      );
      setActiveTab("linter");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleFrontDoorCompileProse(rawProse: string) {
    setBusyAction("prose-lint");
    setToast(null);
    try {
      const res = await fetch("/api/prose-lint", {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify({
          worldId: bundle.world.id,
          prose: rawProse,
          replaceEventId: lastProseEventId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to compile prose");
      if (data.bundle) setBundle(data.bundle);
      if (data.result) setLastRun(data.result);
      if (data.extracted?.eventId) setLastProseEventId(data.extracted.eventId);
      setHasUncheckedChanges(false);
      setActiveTab("linter");
      await refreshPublicRlsPreview();

      const total = data.result?.findings?.length ?? 0;
      const ext = data.extracted;
      const locBit = ext?.locationName ? ` at ${ext.locationName}` : "";
      const charBit =
        ext?.participantNames?.length > 0
          ? ` with ${ext.participantNames.join(", ")}`
          : "";
      showToast(
        total === 0 ? "success" : "info",
        `Compiled ${bundle.world.era_label} ${ext?.year}${locBit}${charBit} into PostgreSQL 17 → ${total} contradiction${total === 1 ? "" : "s"} in ${data.result?.sqlLatencyMs ?? 0}ms ($0 tokens).`
      );
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateCustomRule(input: {
    name: string;
    rule_type: CanonRuleType;
    subject_character_id?: string | null;
    target_location_id?: string | null;
    forbidden_tag?: string | null;
  }) {
    setBusyAction("create-rule");
    setToast(null);
    try {
      const res = await fetch("/api/demo/rules", {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify({
          worldId: bundle.world.id,
          ...input,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create custom rule");
      if (data.bundle) setBundle(data.bundle);

      // Immediately compile canon so the new CANON-CUSTOM diagnostic appears live
      const checkRes = await fetch("/api/canon-check", {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify({ worldId: bundle.world.id }),
      });
      const checkData = await checkRes.json().catch(() => null);
      if (checkRes.ok && checkData) {
        if (checkData.bundle) setBundle(checkData.bundle);
        if (checkData.result) setLastRun(checkData.result);
        setHasUncheckedChanges(false);
        setActiveTab("linter");
        const count = checkData.result?.findings?.length ?? 0;
        showToast(
          "info",
          `Saved custom rule "${input.name}" → PostgreSQL 17 compiled ${count} finding${count === 1 ? "" : "s"} in ${checkData.result?.sqlLatencyMs ?? 0}ms.`
        );
      } else {
        showToast("success", `Saved custom rule "${input.name}". Click Check Canon to run it.`);
      }
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteCustomRule(ruleId: string) {
    setBusyAction(`delete-rule:${ruleId}`);
    setToast(null);
    try {
      const res = await fetch(
        `/api/demo/rules?id=${encodeURIComponent(ruleId)}&worldId=${encodeURIComponent(bundle.world.id)}`,
        {
          method: "DELETE",
          headers: buildHeaders(false),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not delete custom rule");
      if (data.bundle) setBundle(data.bundle);

      const checkRes = await fetch("/api/canon-check", {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify({ worldId: bundle.world.id }),
      });
      const checkData = await checkRes.json().catch(() => null);
      if (checkRes.ok && checkData) {
        if (checkData.bundle) setBundle(checkData.bundle);
        if (checkData.result) setLastRun(checkData.result);
      }
      showToast("info", "Removed custom canon rule and recompiled.");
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
        headers: buildHeaders(true),
        body: JSON.stringify({
          worldId: bundle.world.id,
          prose: proseText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to extract & lint scene");
      if (data.bundle) setBundle(data.bundle);
      if (data.result) setLastRun(data.result);
      setHasUncheckedChanges(false);
      setProseText("");
      setActiveTab("linter");
      await refreshPublicRlsPreview();

      const total = data.result?.findings?.length ?? 0;
      const ext = data.extracted;
      const locBit = ext?.locationName ? ` @ ${ext.locationName}` : "";
      const charBit =
        ext?.participantNames?.length > 0
          ? ` (${ext.participantNames.join(", ")})`
          : "";
      showToast(
        total > 0 ? "info" : "success",
        data.result?.bedrockStatus === "ok"
          ? `Extracted ${bundle.world.era_label} ${ext?.year}${locBit}${charBit} into PostgreSQL → Detected ${total} contradiction${total === 1 ? "" : "s"} (SQL: ${data.result.sqlCount} in ${data.result.sqlLatencyMs}ms · Nova: ${data.result.bedrockCount} in ${data.result.bedrockLatencyMs}ms).`
          : `Extracted ${bundle.world.era_label} ${ext?.year}${locBit}${charBit} into PostgreSQL → Detected ${total} contradiction${total === 1 ? "" : "s"} in ${data.result?.sqlLatencyMs ?? 0}ms ($0 tokens; deep prose review skipped).`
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
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
      {/* World Header */}
      <div className="flex flex-col gap-5 border-b border-white/[0.07] pb-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-stone-400 tabular-nums">
            <span className="uppercase tracking-[0.16em] text-amber-400">
              {mode === "demo"
                ? "Isolated Sandbox · No Login"
                : "Creator Studio · RLS Protected"}
            </span>
            <span className="text-stone-700">·</span>
            <span>
              {bundle.factions.length} Factions · {bundle.characters.length} Characters ·{" "}
              {bundle.events.length} Events
            </span>
            {draftEvents.length > 0 && (
              <>
                <span className="text-stone-700">·</span>
                <span className="text-amber-300">
                  {draftEvents.length} Private Draft{draftEvents.length === 1 ? "" : "s"}
                </span>
              </>
            )}
            {mode === "demo" && demoSessionId && (
              <>
                <span className="text-stone-700">·</span>
                <span
                  title="Each browser gets an isolated demo_session_id so concurrent visitors never clobber each other."
                  className="text-stone-500"
                >
                  session:{demoSessionId.slice(-6)}
                </span>
              </>
            )}
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-stone-100">
            {bundle.world.name}
          </h1>
          <p className="max-w-prose text-sm text-stone-400 leading-relaxed">
            {bundle.world.summary || bundle.world.tagline}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {bundle.world.is_published && (
            <a
              href={`/world/${bundle.world.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/[0.08] px-3 py-2 text-xs font-medium text-emerald-200 hover:border-emerald-400/60 hover:bg-emerald-500/15 transition"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Open Public SSR Wiki ↗
            </a>
          )}
          {mode === "creator" && (
            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-stone-200 hover:bg-white/[0.07] transition cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-amber-400" />
              Import CSV / Markdown
            </button>
          )}
          <button
            type="button"
            onClick={handleRunCanonCheck}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-stone-950 shadow-sm hover:bg-amber-400 disabled:opacity-60 transition cursor-pointer"
          >
            {busyAction === "canon-check" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <SearchCheck className="h-4 w-4" />
            )}
            Check Canon
          </button>
        </div>
      </div>

      {/* Front Door: Paste a Chapter Draft (Primary Demo Interaction) */}
      {mode === "demo" && (
        <div className="space-y-4">
          <ProseFrontDoor
            bundle={bundle}
            prose={frontDoorProse}
            onProseChange={setFrontDoorProse}
            busyAction={busyAction}
            unresolvedErrors={openChecks.length}
            intentionalExceptions={exceptionChecks.length}
            onCompileProse={handleFrontDoorCompileProse}
          />

          {/* Compact Secondary Sandbox Controls + Custom Rules + Inline Fact Editor */}
          <div className="rounded-xl border border-white/[0.07] bg-[#0d1016] p-5 space-y-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-stone-400">
                <Terminal className="h-3.5 w-3.5 text-amber-400/80" />
                Sample Presets &amp; Sandbox Controls
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleInjectScenario("ashfield_paradox")}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/20 disabled:opacity-50 transition cursor-pointer"
                >
                  {busyAction === "inject:ashfield_paradox" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Flame className="h-3.5 w-3.5 text-red-400" />
                  )}
                  Sample #1: Ashfield Paradox
                </button>

                <button
                  type="button"
                  onClick={() => handleInjectScenario("khazara_banquet")}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-orange-500/35 bg-orange-500/10 px-3 py-1.5 text-xs font-medium text-orange-200 hover:bg-orange-500/20 disabled:opacity-50 transition cursor-pointer"
                >
                  {busyAction === "inject:khazara_banquet" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-orange-400" />
                  )}
                  Sample #2: Ruined Khazara Banquet
                </button>

                <button
                  type="button"
                  onClick={handleResetDemo}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-50 transition cursor-pointer"
                >
                  {busyAction === "reset" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" />
                  )}
                  Reset My Sandbox
                </button>
              </div>
            </div>

            <CustomRulesPanel
              bundle={bundle}
              busyAction={busyAction}
              onCreateRule={handleCreateCustomRule}
              onDeleteRule={handleDeleteCustomRule}
            />

          {/* Inline Editable Live Sandbox */}
          <div className="rounded-lg border border-white/[0.08] bg-[#0c0f14] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-stone-300">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Live Sandbox Editor — Edit Arbitrary Facts &amp; Recompile in PostgreSQL 17
              </div>
              <span className="text-[11px] text-zinc-400">
                Try Year <code className="text-sky-200">405</code> vs <code className="text-sky-200">401</code>, Year <code className="text-sky-200">100</code> (unbuilt), or toggle <code className="text-sky-200">artillery</code> tag
              </span>
            </div>

            {editableDemoDrafts.length === 0 ? (
              <p className="text-xs text-zinc-400">
                Click <strong className="text-zinc-200">Compile Prose &amp; Check Canon</strong> or <strong className="text-zinc-200">Sample #1: Ashfield Paradox</strong> above (or add a draft event) to unlock inline Year, Location, Flashback, and Vow Tag editing on your isolated sandbox copy.
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-12 items-end">
                <div className="md:col-span-3">
                  <label className="block text-[10px] font-mono uppercase text-zinc-400 mb-1">
                    Draft Event
                  </label>
                  <select
                    value={sandboxEventId}
                    onChange={(e) => setSelectedSandboxId(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-sky-500 focus:outline-none"
                  >
                    {editableDemoDrafts.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-[10px] font-mono uppercase text-zinc-400 mb-1">
                    Event Year ({bundle.world.era_label})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={9999}
                    value={sandboxYear}
                    onChange={(e) => updateActiveSandboxField({ year: e.target.value })}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block text-[10px] font-mono uppercase text-zinc-400 mb-1">
                    Location
                  </label>
                  <select
                    value={sandboxLocationId}
                    onChange={(e) => updateActiveSandboxField({ location_id: e.target.value })}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="">No specific location</option>
                    {bundle.locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                        {loc.founded_year ? ` (f.${loc.founded_year})` : ""}
                        {loc.destroyed_year ? ` (razed ${loc.destroyed_year})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4 flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sandboxFlashback}
                      onChange={(e) => updateActiveSandboxField({ is_flashback: e.target.checked })}
                      className="rounded border-zinc-600 bg-zinc-950 accent-sky-500"
                    />
                    Flashback
                  </label>

                  <button
                    type="button"
                    onClick={() => handleSaveSandboxDraft(true)}
                    disabled={busyAction !== null}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400 disabled:opacity-50 transition cursor-pointer"
                  >
                    {busyAction === "sandbox-save" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <SearchCheck className="h-3.5 w-3.5" />
                    )}
                    Save &amp; Check Canon
                  </button>
                </div>

                <div className="md:col-span-12 flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] font-mono uppercase text-zinc-500 mr-1">
                    Event Tags (Vow Rules):
                  </span>
                  {COMMON_EVENT_TAGS.map((tag) => {
                    const active = sandboxTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleSandboxTag(tag)}
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] transition cursor-pointer ${
                          active
                            ? "border-sky-400/60 bg-sky-500/20 text-sky-200"
                            : "border-zinc-700 bg-zinc-900 text-zinc-400 hover:border-zinc-500"
                        }`}
                      >
                        {active ? "✓ " : "+ "}
                        {tag}
                      </button>
                    );
                  })}
                  <input
                    type="text"
                    value={sandboxCustomTag}
                    onChange={(e) => setSandboxCustomTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && sandboxCustomTag.trim()) {
                        e.preventDefault();
                        toggleSandboxTag(sandboxCustomTag);
                        setSandboxCustomTag("");
                      }
                    }}
                    placeholder="+ custom tag (Enter)"
                    className="rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 font-mono text-[11px] text-zinc-200 placeholder:text-zinc-600 focus:border-sky-500 focus:outline-none w-36"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Live RLS Spoiler Shield Split Preview */}
          <div className="grid gap-3 border-t border-zinc-800/80 pt-4 md:grid-cols-2">
            <div className="rounded-xl border border-purple-500/30 bg-purple-950/15 p-3.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-purple-300">
                <span className="inline-flex items-center gap-1.5">
                  <EyeOff className="h-3.5 w-3.5" />
                  AUTHOR DRAFT VIEW (YOUR SANDBOX)
                </span>
                <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px]">
                  {publishedEvents.length} Published + {draftEvents.length} Private
                </span>
              </div>
              {draftEvents.length === 0 ? (
                <p className="mt-2 text-xs text-zinc-400">
                  No private drafts yet. Inject a contradiction or paste prose to see
                  PostgreSQL RLS shield your unpublished plot twists from readers.
                </p>
              ) : (
                <ul className="mt-2 space-y-1 text-xs text-purple-100">
                  {draftEvents.slice(0, 3).map((ev) => (
                    <li key={ev.id} className="flex items-center gap-1.5 truncate">
                      <span className="h-1.5 w-1.5 rounded-full bg-purple-400 shrink-0" />
                      <span className="truncate font-medium">{ev.title}</span>
                      <span className="font-mono text-[10px] text-purple-300/80 shrink-0">
                        ({bundle.world.era_label} {ev.year} · is_published=false)
                      </span>
                    </li>
                  ))}
                  {draftEvents.length > 3 && (
                    <li className="text-[11px] text-purple-300/70">
                      +{draftEvents.length - 3} more private draft(s)
                    </li>
                  )}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-3.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-emerald-300">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" />
                  PUBLIC READER WIKI (LIVE ANON RLS)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={refreshPublicRlsPreview}
                    disabled={rlsRefreshing}
                    className="inline-flex items-center gap-1 rounded border border-emerald-500/30 px-1.5 py-0.5 text-[10px] text-emerald-200 hover:bg-emerald-500/20 transition cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-2.5 w-2.5 ${rlsRefreshing ? "animate-spin" : ""}`}
                    />
                    Verify
                  </button>
                  <a
                    href={`/world/${bundle.world.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-100 hover:bg-emerald-500/30 transition"
                  >
                    Open Public SSR Wiki ↗
                  </a>
                </div>
              </div>
              <p className="mt-2 text-xs text-zinc-300">
                <strong className="text-emerald-300">
                  {publicEvents.length} Published Events
                </strong>{" "}
                returned by PostgreSQL <code className="text-emerald-200">anon</code>{" "}
                role ·{" "}
                <strong className="text-zinc-100">
                  {draftEvents.length} Private Spoiler
                  {draftEvents.length === 1 ? "" : "s"} Hidden by RLS
                </strong>
                .
              </p>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[10px] text-zinc-500">
                  GET /api/demo/world?view=public → is_published = true enforced in Postgres 17
                </p>
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] text-sky-300">
                  <ShieldCheck className="h-2.5 w-2.5" />
                  Timeline &amp; Vow Checked
                </span>
              </div>
            </div>
          </div>
        </div>
        </div>
      )}

      {mode === "creator" && (
        <CustomRulesPanel
          bundle={bundle}
          busyAction={busyAction}
          onCreateRule={handleCreateCustomRule}
          onDeleteRule={handleDeleteCustomRule}
        />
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

      {/* Real Per-Layer Telemetry Strip */}
      {lastRun && (
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-400">
              <Database className="h-3.5 w-3.5 text-sky-400" />
              Layer 1 · Postgres 17 SQL ($0)
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-bold text-zinc-100">
                {lastRun.sqlCount}{" "}
                <span className="text-xs font-normal text-zinc-400">found</span>
              </span>
              <span className="font-mono text-xs text-sky-300">
                {lastRun.sqlLatencyMs} ms
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-400">
              <Cpu className="h-3.5 w-3.5 text-amber-400" />
              Layer 2 · Amazon Nova Tool Call
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              {lastRun.bedrockStatus === "ok" ? (
                <span className="text-xl font-bold text-zinc-100">
                  {lastRun.bedrockCount}{" "}
                  <span className="text-xs font-normal text-zinc-400">
                    narrative
                  </span>
                </span>
              ) : (
                <span className="text-base font-semibold text-zinc-300">
                  Skipped{" "}
                  <span className="text-xs font-normal text-zinc-500">
                    (restricted)
                  </span>
                </span>
              )}
              <span className="font-mono text-xs text-amber-300">
                {lastRun.bedrockLatencyMs} ms
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
            <div className="text-[11px] font-mono text-zinc-400">
              Bedrock Model &amp; Tool
            </div>
            <div className="mt-1 truncate font-mono text-xs text-amber-300 pt-1">
              {lastRun.modelUsed}
            </div>
            <div className="truncate font-mono text-[10px] text-zinc-500">
              {lastRun.bedrockToolContract?.toolName ?? "report_canon_contradictions"}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-400">
              <Clock className="h-3.5 w-3.5 text-emerald-400" />
              Total Pipeline Latency
            </div>
            <div className="mt-1 text-xl font-bold text-zinc-100">
              {lastRun.durationMs}{" "}
              <span className="text-xs font-normal text-zinc-400">ms</span>
            </div>
            <div className="font-mono text-[10px] text-zinc-500">
              SQL-first sequential (0 wasted tokens)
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
          {/* Independent Layer Status & Exception Summary Header */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-zinc-100">
                <span className={openChecks.length > 0 ? "text-red-300" : "text-emerald-300"}>
                  {openChecks.length} unresolved error{openChecks.length === 1 ? "" : "s"}
                </span>
                <span className="text-zinc-600">·</span>
                <span className="text-sky-300">
                  {exceptionChecks.length} intentional exception
                  {exceptionChecks.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="space-y-0.5 text-xs font-mono">
                <div className="text-emerald-300/90">
                  ✓ Timeline, Location &amp; Sworn-Vow Checks{" "}
                  {lastRun
                    ? `Completed (PostgreSQL 17 · 0 LLM tokens · ${lastRun.sqlLatencyMs} ms)`
                    : "Ready (PostgreSQL 17 RPC · CANON-001 to CANON-005 · 0 LLM tokens)"}
                </div>
                {lastRun?.bedrockStatus === "ok" ? (
                  <div className="text-emerald-300/90">
                    ✓ Deep Prose Review Completed (Amazon Nova Converse ·{" "}
                    {lastRun.bedrockLatencyMs} ms)
                  </div>
                ) : (
                  <div className="text-zinc-400">
                    — {BEDROCK_SKIPPED_MESSAGE}
                  </div>
                )}
              </div>
            </div>

          </div>

          {openChecks.length === 0 ? (
            hasUncheckedChanges || (draftEvents.length > 0 && !lastRun) ? (
              <div className="rounded-2xl border border-amber-500/35 bg-amber-500/5 p-8 text-center">
                <AlertTriangle className="mx-auto h-10 w-10 text-amber-400" />
                <h2 className="mt-3 font-serif text-2xl font-semibold text-zinc-100">
                  Unchecked Drafts Pending — Click Check Canon
                </h2>
                <p className="mx-auto mt-1 max-w-xl text-sm text-zinc-400">
                  You have {draftEvents.length} unpublished draft event
                  {draftEvents.length === 1 ? "" : "s"} or recent edits that have not been
                  checked yet. Run Check Canon to execute all 5 deterministic PostgreSQL 17
                  rules (timelines, locations, and sworn vows).
                </p>
                <button
                  type="button"
                  onClick={handleRunCanonCheck}
                  disabled={busyAction !== null}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-60 transition cursor-pointer"
                >
                  <SearchCheck className="h-4 w-4" />
                  Check Canon Now
                </button>
              </div>
            ) : exceptionChecks.length > 0 ? (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-8 text-center">
                <ShieldCheck className="mx-auto h-10 w-10 text-amber-400" />
                <h2 className="mt-3 font-serif text-2xl font-semibold text-zinc-100">
                  0 Unresolved Contradictions · {exceptionChecks.length} Intentional Exception
                  {exceptionChecks.length === 1 ? "" : "s"} Acknowledged
                </h2>
                <p className="mx-auto mt-1 max-w-2xl text-sm text-zinc-400">
                  {exceptionChecks.length} finding
                  {exceptionChecks.length === 1 ? " is" : "s are"} recorded as an intentional
                  narrative exception rather than strict canon compliance. Remaining deterministic
                  PostgreSQL 17 checks completed across {bundle.events.length} events in{" "}
                  <span className="font-mono text-sky-300">
                    {lastRun?.sqlLatencyMs ?? 0} ms
                  </span>{" "}
                  for 0 LLM tokens.{" "}
                  {isBedrockDegraded ? BEDROCK_SKIPPED_MESSAGE : ""}
                </p>
              </div>
            ) : isBedrockDegraded ? (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-8 text-center">
                <ShieldCheck className="mx-auto h-10 w-10 text-emerald-400" />
                <h2 className="mt-3 font-serif text-2xl font-semibold text-zinc-100">
                  All Deterministic Canon Checks Passed
                </h2>
                <p className="mx-auto mt-1 max-w-2xl text-sm text-zinc-400">
                  All 5 built-in PostgreSQL 17 rules plus{" "}
                  {bundle.canonRules?.length ?? 0} author-defined rule
                  {(bundle.canonRules?.length ?? 0) === 1 ? "" : "s"} passed across{" "}
                  {bundle.events.length} events in{" "}
                  <span className="font-mono text-sky-300">
                    {lastRun?.sqlLatencyMs ?? 0} ms
                  </span>{" "}
                  for 0 LLM tokens. {BEDROCK_SKIPPED_MESSAGE}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-8 text-center">
                <ShieldCheck className="mx-auto h-10 w-10 text-emerald-400" />
                <h2 className="mt-3 font-serif text-2xl font-semibold text-zinc-100">
                  All Deterministic Canon Checks Passed
                </h2>
                <p className="mx-auto mt-1 max-w-xl text-sm text-zinc-400">
                  {lastRun
                    ? `PostgreSQL 17 SQL (${lastRun.sqlLatencyMs}ms) and Amazon Nova (${lastRun.bedrockLatencyMs}ms) found 0 contradictions across ${bundle.events.length} events.`
                    : `Clean seeded baseline: ${bundle.events.length} published canon events and ${bundle.characters.length} characters with 0 open contradictions.`}
                  {mode === "demo" && !lastRun
                    ? ' Click "Compile Prose & Check Canon" above to watch PostgreSQL 17 catch both a dead commander (CANON-001) and a broken Bloodless Oath (CANON-005) from raw prose.'
                    : ""}
                </p>
              </div>
            )
          ) : (
            <div className="space-y-4">
              {openChecks.map((finding) => {
                const isSql = finding.source === "sql_deterministic";
                const ruleId = getCanonRuleId(finding.contradiction_type, finding.source);
                const targetEventId =
                  finding.suggested_fix_payload?.event_id ?? finding.event_id;
                const isProtectedSeed =
                  mode === "demo" && isSeededDemoEventId(targetEventId);
                const linkedEvent = targetEventId ? eventById.get(targetEventId) : null;
                const linkedChar = finding.character_id
                  ? charById.get(finding.character_id)
                  : null;
                const linkedLoc = linkedEvent?.location_id
                  ? locationById.get(linkedEvent.location_id)
                  : null;

                // Build explicit Established Canon Record vs Draft Event Record comparison
                let canonRecordSummary = "Established world canon";
                if (linkedChar) {
                  if (finding.contradiction_type === "sworn_vow_conflict") {
                    canonRecordSummary = `${linkedChar.name} · vow_forbids = "${linkedChar.vow_forbids ?? "artillery"}"`;
                  } else if (linkedChar.death_year) {
                    canonRecordSummary = `${linkedChar.name} · birth_year = ${linkedChar.birth_year ?? "?"} · death_year = ${linkedChar.death_year}`;
                  } else {
                    canonRecordSummary = `${linkedChar.name} · birth_year = ${linkedChar.birth_year ?? "?"} · status = ${linkedChar.status}`;
                  }
                } else if (linkedLoc) {
                  canonRecordSummary = `${linkedLoc.name} · founded = ${linkedLoc.founded_year ?? "?"} · destroyed = ${linkedLoc.destroyed_year ?? "Active"}`;
                }

                const draftRecordSummary = linkedEvent
                  ? `${linkedEvent.title} · year = ${linkedEvent.year}${linkedLoc ? ` · location = ${linkedLoc.name}` : ""}${linkedEvent.event_tags && linkedEvent.event_tags.length > 0 ? ` · tags = [${linkedEvent.event_tags.join(", ")}]` : ""}`
                  : finding.evidence;

                const isExceptionFormOpen = exceptionTargetId === finding.id;

                return (
                  <div
                    key={finding.id}
                    className={`rounded-xl border border-white/[0.08] border-l-2 bg-[#0f1218] p-5 sm:p-6 space-y-4 shadow-[0_8px_28px_rgba(0,0,0,0.28)] ${
                      finding.severity === "critical"
                        ? "border-l-red-400/85"
                        : "border-l-amber-400/85"
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] tabular-nums">
                        <span
                          className={`font-semibold ${
                            finding.severity === "critical"
                              ? "text-red-300"
                              : "text-amber-300"
                          }`}
                        >
                          {ruleId}
                        </span>
                        <span className="text-stone-700">·</span>
                        <span
                          className={`uppercase tracking-wider text-[10px] ${
                            finding.severity === "critical"
                              ? "text-red-400/90"
                              : "text-amber-400/90"
                          }`}
                        >
                          {finding.severity}
                        </span>
                        <span className="text-stone-700">·</span>
                        <span className="inline-flex items-center gap-1 text-stone-400">
                          {isSql ? (
                            <Database className="h-3 w-3 text-emerald-400/80" />
                          ) : (
                            <Cpu className="h-3 w-3 text-amber-400/80" />
                          )}
                          {isSql
                            ? "PostgreSQL 17 · $0"
                            : `Amazon Nova (${finding.model_id})`}
                        </span>
                        <span className="text-stone-700">·</span>
                        <span className="text-stone-500">
                          {finding.contradiction_type}
                        </span>
                      </div>
                      <h3 className="font-serif text-xl sm:text-2xl font-semibold text-stone-100 leading-snug">
                        {finding.title}
                      </h3>
                    </div>

                    <p className="text-sm text-stone-300 leading-relaxed max-w-prose">
                      {finding.explanation}
                    </p>

                    {/* Side-by-Side Conflicting Records Diagnostic */}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-white/[0.07] bg-[#090b0f] px-3.5 py-2.5">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-400/90">
                          Established Canon Record
                        </div>
                        <div className="mt-1 font-mono text-xs tabular-nums text-stone-200">
                          {canonRecordSummary}
                        </div>
                      </div>
                      <div className="rounded-lg border border-red-500/25 bg-[#090b0f] px-3.5 py-2.5">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-red-300/90">
                          Conflicting Draft Record
                        </div>
                        <div className="mt-1 font-mono text-xs tabular-nums text-stone-200">
                          {draftRecordSummary}
                        </div>
                      </div>
                    </div>

                    {/* 1-Click Fix + Intentional Exception Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.06] pt-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {!isProtectedSeed &&
                          finding.suggested_fix_action !== "dismiss" && (
                            <button
                              type="button"
                              onClick={() =>
                                handleResolveFinding(finding, "apply_suggested")
                              }
                              disabled={busyAction !== null}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400/95 px-3.5 py-1.5 text-xs font-semibold text-stone-950 hover:bg-emerald-300 disabled:opacity-50 transition cursor-pointer"
                            >
                              {busyAction ===
                              `resolve:${finding.id}:apply_suggested` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Wrench className="h-3.5 w-3.5" />
                              )}
                              1-Click Fix: {finding.suggested_fix_label}
                            </button>
                          )}

                        {!isProtectedSeed &&
                          finding.suggested_fix_payload?.alt_mark_flashback && (
                            <button
                              type="button"
                              onClick={() =>
                                handleResolveFinding(finding, "mark_flashback")
                              }
                              disabled={busyAction !== null}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-stone-200 hover:bg-white/[0.08] disabled:opacity-50 transition cursor-pointer"
                            >
                              <History className="h-3.5 w-3.5 text-amber-400" />
                              Mark as Flashback
                            </button>
                          )}

                        <button
                          type="button"
                          onClick={() => {
                            if (isExceptionFormOpen) {
                              setExceptionTargetId(null);
                            } else {
                              setExceptionTargetId(finding.id);
                              setExceptionReason(
                                finding.contradiction_type === "sworn_vow_conflict"
                                  ? "deliberate_oath_break"
                                  : "ghost_resurrection"
                              );
                            }
                          }}
                          disabled={busyAction !== null}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/[0.09] px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/18 disabled:opacity-50 transition cursor-pointer"
                        >
                          <BookmarkCheck className="h-3.5 w-3.5 text-amber-300" />
                          Intentional Exception
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        {!isProtectedSeed && targetEventId && (
                          <button
                            type="button"
                            onClick={() =>
                              handleResolveFinding(finding, "delete_event")
                            }
                            disabled={busyAction !== null}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-red-300/80 hover:text-red-200 hover:bg-red-500/10 disabled:opacity-50 transition cursor-pointer"
                          >
                            Delete Draft
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleResolveFinding(finding, "dismiss")}
                          disabled={busyAction !== null}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-stone-500 hover:text-stone-200 transition cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>

                    {/* Inline Intentional Exception Form */}
                    {isExceptionFormOpen && (
                      <div className="rounded-xl border border-sky-500/35 bg-sky-950/25 p-3.5 space-y-3">
                        <div className="text-xs font-semibold text-sky-200">
                          Honor Creative Intent — Record Intentional Narrative Exception
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-12">
                          <div className="sm:col-span-4">
                            <label className="block text-[10px] font-mono uppercase text-zinc-400 mb-1">
                              Exception Type
                            </label>
                            <select
                              value={exceptionReason}
                              onChange={(e) =>
                                setExceptionReason(e.target.value as ExceptionReason)
                              }
                              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-sky-500 focus:outline-none"
                            >
                              {Object.entries(EXCEPTION_REASON_LABELS).map(
                                ([val, label]) => (
                                  <option key={val} value={val}>
                                    {label}
                                  </option>
                                )
                              )}
                            </select>
                          </div>
                          <div className="sm:col-span-6">
                            <label className="block text-[10px] font-mono uppercase text-zinc-400 mb-1">
                              Author Note (optional, max 200 chars)
                            </label>
                            <input
                              type="text"
                              maxLength={200}
                              value={exceptionNote}
                              onChange={(e) => setExceptionNote(e.target.value)}
                              placeholder="e.g., Varyn returns as an apparition haunting Ashfield"
                              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-sky-500 focus:outline-none"
                            />
                          </div>
                          <div className="sm:col-span-2 flex items-end">
                            <button
                              type="button"
                              onClick={() => handleRecordException(finding)}
                              disabled={busyAction !== null}
                              className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400 disabled:opacity-50 transition cursor-pointer"
                            >
                              {busyAction === `exception:${finding.id}` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <BookmarkCheck className="h-3.5 w-3.5" />
                              )}
                              Save
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Acknowledged Intentional Author Exceptions */}
          {exceptionChecks.length > 0 && (
            <div className="rounded-xl border border-sky-500/30 bg-sky-950/15 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-sky-300">
                  <BookmarkCheck className="h-3.5 w-3.5" />
                  Acknowledged Intentional Exceptions ({exceptionChecks.length})
                </div>
                <span className="text-[11px] text-zinc-400">
                  Preserved across future Canon Checks
                </span>
              </div>
              <div className="space-y-2">
                {exceptionChecks.map((item) => {
                  const reasonKey =
                    item.exception_reason ??
                    item.suggested_fix_payload?.exception_reason ??
                    "ghost_resurrection";
                  const note =
                    item.exception_note ??
                    item.suggested_fix_payload?.exception_note ??
                    null;
                  const ruleId = getCanonRuleId(item.contradiction_type, item.source);
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border border-sky-500/20 bg-zinc-950/60 px-3 py-2.5 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                            {ruleId}
                          </span>
                          <span className="font-medium text-zinc-200">{item.title}</span>
                        </div>
                        <span className="rounded-full border border-sky-500/35 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] text-sky-200">
                          {EXCEPTION_REASON_LABELS[reasonKey] ?? reasonKey}
                        </span>
                      </div>
                      {note && (
                        <p className="text-zinc-400 italic">Author note: &ldquo;{note}&rdquo;</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Collapsible "Inspect Nova Converse Tool Schema & Live SQL Output" Drawer */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowPayloadDrawer((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-mono text-zinc-300 hover:bg-zinc-900/70 transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Code2 className="h-4 w-4 text-amber-400" />
                Inspect Nova Converse Tool Schema &amp; Live SQL Output (PostgreSQL 17 +
                Bedrock Zod Contract)
              </span>
              {showPayloadDrawer ? (
                <ChevronUp className="h-4 w-4 text-zinc-500" />
              ) : (
                <ChevronDown className="h-4 w-4 text-zinc-500" />
              )}
            </button>

            {showPayloadDrawer && (
              <div className="border-t border-zinc-800 p-4 space-y-4">
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
                      Layer 1 · Live PostgreSQL 17 RPC Output (CANON-001..005 · $0)
                    </div>
                    <pre className="max-h-64 overflow-auto rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] text-zinc-300">
                      {JSON.stringify(
                        lastRun
                          ? {
                              rpc: "public.check_deterministic_canon(p_world_id, p_demo_session_id)",
                              sqlLatencyMs: lastRun.sqlLatencyMs,
                              findingsCount: lastRun.sqlCount,
                              findings: lastRun.sqlFindingsRaw,
                            }
                          : {
                              rpc: "public.check_deterministic_canon(p_world_id, p_demo_session_id)",
                              rules: [
                                "CANON-001: posthumous_participation",
                                "CANON-002: pre_birth_participation",
                                "CANON-003: destroyed_location_conflict",
                                "CANON-004: unbuilt_location_conflict",
                                "CANON-005: sworn_vow_conflict",
                              ],
                              status: "Click Check Canon to inspect live SQL RPC output",
                            },
                        null,
                        2
                      )}
                    </pre>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-amber-300">
                      Layer 2 · Amazon Nova Converse Tool Contract (Zod Validated)
                    </div>
                    <pre className="max-h-64 overflow-auto rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] text-zinc-300">
                      {JSON.stringify(
                        {
                          modelId:
                            lastRun?.bedrockToolContract?.modelId ??
                            "global.amazon.nova-2-lite-v1:0",
                          region: lastRun?.bedrockToolContract?.region ?? "ap-southeast-2",
                          toolName:
                            lastRun?.bedrockToolContract?.toolName ??
                            "report_canon_contradictions",
                          bedrockStatus: lastRun?.bedrockStatus ?? "not_run_yet",
                          bedrockLatencyMs: lastRun?.bedrockLatencyMs ?? 0,
                          zodValidated:
                            lastRun?.bedrockToolContract?.zodValidated ?? false,
                          requiredFields:
                            lastRun?.bedrockToolContract?.requiredFields ?? [
                              "severity",
                              "contradiction_type",
                              "title",
                              "explanation",
                              "evidence",
                              "suggested_fix_action",
                              "suggested_fix_label",
                            ],
                          contradictionTypes:
                            lastRun?.bedrockToolContract?.contradictionTypes ?? [
                              "oath_violation",
                              "allegiance_conflict",
                              "relationship_conflict",
                              "location_state_conflict",
                              "chronology_logic",
                              "character_voice_conflict",
                            ],
                          unitTests: "npm test -> src/lib/__tests__/canon-linter.test.mjs",
                        },
                        null,
                        2
                      )}
                    </pre>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3 text-xs text-zinc-400">
                  <span>
                    No simulated AI output is injected into the live UI. Mock fixtures for
                    the Zod <code className="text-zinc-200">report_canon_contradictions</code>{" "}
                    contract live strictly in the unit test suite.
                  </span>
                  <a
                    href="https://github.com/suganthikannan093-hue/lorekeeper/blob/main/src/lib/__tests__/canon-linter.test.mjs"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-amber-300 hover:text-amber-200 underline"
                  >
                    View Unit Tests on GitHub
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            )}
          </div>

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
                <Terminal className="h-3 w-3" />
                Prose → PostgreSQL → Continuity Compiler
              </div>
              <h2 className="mt-2 font-serif text-2xl font-semibold text-zinc-100">
                Lint a Story Scene (Paste Prose)
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Write naturally like a novelist. LoreKeeper extracts the year, location, and
                canonical characters into a private PostgreSQL draft and immediately runs the
                PostgreSQL 17 SQL + optional Amazon Nova Canon Check.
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
              Extract Entities &amp; Check Canon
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
      {mode === "creator" && (
        <WorldImportModal
          worldId={bundle.world.id}
          open={importModalOpen}
          onClose={() => setImportModalOpen(false)}
          onImported={async () => {
            window.location.reload();
          }}
        />
      )}
    </div>
  );
}
