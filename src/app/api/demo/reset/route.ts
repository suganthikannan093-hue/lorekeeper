import { NextRequest, NextResponse } from "next/server";
import { createServiceServerClient } from "@/lib/amplify-server";
import { DEMO_WORLD_ID, SEEDED_DEMO_EVENT_IDS } from "@/lib/demo-scenarios";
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
    const admin = createServiceServerClient();

    // Fetch all current events in the demo world and remove any non-seeded draft events
    const { data: events, error: fetchErr } = await admin
      .from("events")
      .select("id")
      .eq("world_id", DEMO_WORLD_ID);

    if (fetchErr) {
      throw new Error(fetchErr.message);
    }

    const seededSet = new Set<string>(SEEDED_DEMO_EVENT_IDS);
    const extraIds = (events ?? [])
      .map((e: { id: string }) => e.id)
      .filter((id: string) => !seededSet.has(id));

    if (extraIds.length > 0) {
      const { error: delEventsErr } = await admin
        .from("events")
        .delete()
        .in("id", extraIds);
      if (delEventsErr) {
        throw new Error(delEventsErr.message);
      }
    }

    const { error: delChecksErr } = await admin
      .from("canon_checks")
      .delete()
      .eq("world_id", DEMO_WORLD_ID);

    if (delChecksErr) {
      throw new Error(delChecksErr.message);
    }

    const bundle = await fetchWorldBundleById(admin, DEMO_WORLD_ID);
    return NextResponse.json({ reset: true, removedDrafts: extraIds.length, bundle });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
