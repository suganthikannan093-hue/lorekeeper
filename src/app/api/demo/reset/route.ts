import { NextRequest, NextResponse } from "next/server";
import { createServiceServerClient } from "@/lib/amplify-server";
import {
  DEMO_SESSION_HEADER,
  DEMO_WORLD_ID,
  SEEDED_DEMO_EVENT_IDS,
  SEEDED_DEMO_EVENTS,
  SEEDED_DEMO_PARTICIPANTS,
  parseDemoSessionId,
} from "@/lib/demo-scenarios";
import { checkRateLimit } from "@/lib/rate-limit";
import { fetchWorldBundleById } from "@/lib/world-data";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`demo-reset:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const demoSessionId = parseDemoSessionId(req.headers.get(DEMO_SESSION_HEADER));
    const admin = createServiceServerClient();
    const seededSet = new Set<string>(SEEDED_DEMO_EVENT_IDS);

    // 1. Delete non-seeded draft events scoped to this visitor's session
    let eventsQuery = admin
      .from("events")
      .select("id")
      .eq("world_id", DEMO_WORLD_ID);

    if (demoSessionId) {
      eventsQuery = eventsQuery.eq("demo_session_id", demoSessionId);
    } else {
      eventsQuery = eventsQuery.is("demo_session_id", null);
    }

    let eventsRes = await eventsQuery;
    if (
      eventsRes.error &&
      String(eventsRes.error.message ?? "").toLowerCase().includes("demo_session_id")
    ) {
      eventsRes = await admin
        .from("events")
        .select("id")
        .eq("world_id", DEMO_WORLD_ID);
    }

    if (eventsRes.error) {
      console.error("[demo/reset] Failed querying draft events:", eventsRes.error);
      return NextResponse.json(
        { error: "Could not reset the sandbox right now. Please try again." },
        { status: 500 }
      );
    }

    const extraIds = (eventsRes.data ?? [])
      .map((e: { id: string }) => e.id)
      .filter((id: string) => !seededSet.has(id));

    if (extraIds.length > 0) {
      const { error: delErr } = await admin
        .from("events")
        .delete()
        .in("id", extraIds);
      if (delErr) {
        console.error("[demo/reset] Failed deleting draft events:", delErr);
        return NextResponse.json(
          { error: "Could not clear draft events during reset. Please retry." },
          { status: 500 }
        );
      }
    }

    // 2. Clear canon_checks scoped to this visitor's session
    let checksDelete = admin
      .from("canon_checks")
      .delete()
      .eq("world_id", DEMO_WORLD_ID);
    if (demoSessionId) {
      checksDelete = checksDelete.eq("demo_session_id", demoSessionId);
    } else {
      checksDelete = checksDelete.is("demo_session_id", null);
    }
    let checksRes = await checksDelete;
    if (
      checksRes.error &&
      String(checksRes.error.message ?? "").toLowerCase().includes("demo_session_id")
    ) {
      checksRes = await admin
        .from("canon_checks")
        .delete()
        .eq("world_id", DEMO_WORLD_ID);
    }
    if (checksRes.error) {
      console.error("[demo/reset] Failed clearing canon checks:", checksRes.error);
      return NextResponse.json(
        { error: "Could not clear previous diagnostics during reset. Please retry." },
        { status: 500 }
      );
    }

    // 3. Clear session-scoped custom canon_rules (safe no-op if migration not yet applied)
    let rulesDelete = admin
      .from("canon_rules")
      .delete()
      .eq("world_id", DEMO_WORLD_ID);
    if (demoSessionId) {
      rulesDelete = rulesDelete.eq("demo_session_id", demoSessionId);
    } else {
      rulesDelete = rulesDelete.is("demo_session_id", null);
    }
    const rulesRes = await rulesDelete;
    if (rulesRes.error) {
      const msg = String(rulesRes.error.message ?? "").toLowerCase();
      if (!msg.includes("canon_rules") && !msg.includes("does not exist") && !msg.includes("schema cache")) {
        console.error("[demo/reset] Failed clearing custom rules:", rulesRes.error);
      }
    }

    // 4. Idempotently restore all 6 seeded canon events & their 11 participants.
    //    Use onConflict: "event_id,character_id" (without forcing hardcoded participant IDs)
    //    so seeded rows inserted with generated UUIDs never trigger a duplicate-key 500.
    const { error: upsertEventsErr } = await admin
      .from("events")
      .upsert(SEEDED_DEMO_EVENTS, { onConflict: "id" });
    if (upsertEventsErr) {
      console.error("[demo/reset] Failed restoring seeded events:", upsertEventsErr);
      return NextResponse.json(
        { error: "Could not restore baseline canon events. Please retry." },
        { status: 500 }
      );
    }

    const participantsWithoutId = SEEDED_DEMO_PARTICIPANTS.map((p) => ({
      world_id: p.world_id,
      owner_id: p.owner_id,
      event_id: p.event_id,
      character_id: p.character_id,
      role: p.role,
    }));

    const { error: upsertPartsErr } = await admin
      .from("event_participants")
      .upsert(participantsWithoutId, { onConflict: "event_id,character_id" });
    if (upsertPartsErr) {
      console.error("[demo/reset] Failed restoring seeded participants:", upsertPartsErr);
      return NextResponse.json(
        { error: "Could not restore baseline participants. Please retry." },
        { status: 500 }
      );
    }

    const bundle = await fetchWorldBundleById(admin, DEMO_WORLD_ID, {
      demoSessionId,
    });
    return NextResponse.json({
      reset: true,
      removedDraftEvents: extraIds.length,
      restoredSeededEvents: SEEDED_DEMO_EVENTS.length,
      bundle,
    });
  } catch (err) {
    console.error("[demo/reset] Unexpected error:", err);
    return NextResponse.json(
      { error: "Sandbox reset encountered an unexpected issue. Please try again." },
      { status: 500 }
    );
  }
}
