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
    // (if no session header is present, only clean legacy unscoped non-seeded rows).
    let eventsQuery = admin
      .from("events")
      .select("id")
      .eq("world_id", DEMO_WORLD_ID);

    if (demoSessionId) {
      eventsQuery = eventsQuery.eq("demo_session_id", demoSessionId);
    }

    let eventsRes = await eventsQuery;
    if (
      eventsRes.error &&
      demoSessionId &&
      String(eventsRes.error.message ?? "").toLowerCase().includes("demo_session_id")
    ) {
      eventsRes = await admin
        .from("events")
        .select("id")
        .eq("world_id", DEMO_WORLD_ID);
    }

    if (eventsRes.error) {
      throw new Error(eventsRes.error.message);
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
        throw new Error(`Failed deleting draft events: ${delErr.message}`);
      }
    }

    // 2. Clear canon_checks scoped to this visitor's session
    let checksDelete = admin
      .from("canon_checks")
      .delete()
      .eq("world_id", DEMO_WORLD_ID);
    if (demoSessionId) {
      checksDelete = checksDelete.eq("demo_session_id", demoSessionId);
    }
    let checksRes = await checksDelete;
    if (
      checksRes.error &&
      demoSessionId &&
      String(checksRes.error.message ?? "").toLowerCase().includes("demo_session_id")
    ) {
      checksRes = await admin
        .from("canon_checks")
        .delete()
        .eq("world_id", DEMO_WORLD_ID);
    }
    if (checksRes.error) {
      throw new Error(`Failed clearing canon checks: ${checksRes.error.message}`);
    }

    // 3. Idempotently restore all 6 seeded canon events & their 11 participants
    // so seeded canon can never remain missing or mutated.
    const { error: upsertEventsErr } = await admin
      .from("events")
      .upsert(SEEDED_DEMO_EVENTS, { onConflict: "id" });
    if (upsertEventsErr) {
      throw new Error(`Failed restoring seeded events: ${upsertEventsErr.message}`);
    }

    const { error: upsertPartsErr } = await admin
      .from("event_participants")
      .upsert(SEEDED_DEMO_PARTICIPANTS, { onConflict: "id" });
    if (upsertPartsErr) {
      throw new Error(
        `Failed restoring seeded participants: ${upsertPartsErr.message}`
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
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
