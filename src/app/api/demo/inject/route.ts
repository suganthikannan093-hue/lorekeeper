import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceServerClient } from "@/lib/amplify-server";
import {
  DEMO_OWNER_ID,
  DEMO_SCENARIOS,
  DEMO_SESSION_HEADER,
  DEMO_WORLD_ID,
  parseDemoSessionId,
} from "@/lib/demo-scenarios";
import { checkRateLimit } from "@/lib/rate-limit";
import { fetchWorldBundleById } from "@/lib/world-data";

const InjectSchema = z.object({
  scenario: z
    .enum(["ashfield_paradox", "khazara_banquet"])
    .default("ashfield_paradox"),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`demo-inject:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const raw = await req.json().catch(() => ({}));
    const parsed = InjectSchema.safeParse(raw);
    const scenarioKey = parsed.success ? parsed.data.scenario : "ashfield_paradox";
    const scenario = DEMO_SCENARIOS[scenarioKey];
    const demoSessionId = parseDemoSessionId(req.headers.get(DEMO_SESSION_HEADER));

    const admin = createServiceServerClient();

    // Prevent duplicating the same scenario inside this visitor's session
    let existingQuery = admin
      .from("events")
      .select("id")
      .eq("world_id", DEMO_WORLD_ID)
      .eq("title", scenario.event.title);
    if (demoSessionId) {
      existingQuery = existingQuery.eq("demo_session_id", demoSessionId);
    }

    let existingRes = await existingQuery.maybeSingle();
    if (
      existingRes.error &&
      demoSessionId &&
      String(existingRes.error.message ?? "").toLowerCase().includes("demo_session_id")
    ) {
      existingRes = await admin
        .from("events")
        .select("id")
        .eq("world_id", DEMO_WORLD_ID)
        .eq("title", scenario.event.title)
        .maybeSingle();
    }

    if (existingRes.data) {
      const bundle = await fetchWorldBundleById(admin, DEMO_WORLD_ID, {
        demoSessionId,
      });
      return NextResponse.json({
        alreadyInjected: true,
        scenario: scenarioKey,
        eventId: existingRes.data.id,
        bundle,
      });
    }

    const basePayload: Record<string, unknown> = {
      world_id: DEMO_WORLD_ID,
      owner_id: DEMO_OWNER_ID,
      ...scenario.event,
      ...(demoSessionId ? { demo_session_id: demoSessionId } : {}),
    };

    let insertRes = await admin
      .from("events")
      .insert(basePayload)
      .select()
      .single();

    if (insertRes.error) {
      const errMsg = String(insertRes.error.message ?? "").toLowerCase();
      if (errMsg.includes("demo_session_id") || errMsg.includes("event_tags")) {
        const retryPayload = { ...basePayload };
        if (errMsg.includes("demo_session_id")) delete retryPayload.demo_session_id;
        if (errMsg.includes("event_tags")) delete retryPayload.event_tags;
        insertRes = await admin
          .from("events")
          .insert(retryPayload)
          .select()
          .single();

        if (insertRes.error) {
          const secondErr = String(insertRes.error.message ?? "").toLowerCase();
          if (secondErr.includes("demo_session_id") || secondErr.includes("event_tags")) {
            delete retryPayload.demo_session_id;
            delete retryPayload.event_tags;
            insertRes = await admin
              .from("events")
              .insert(retryPayload)
              .select()
              .single();
          }
        }
      }
    }

    const newEvent = insertRes.data;
    if (insertRes.error || !newEvent) {
      throw new Error(insertRes.error?.message ?? "Failed to inject scenario event");
    }

    const { error: partErr } = await admin.from("event_participants").insert(
      scenario.participants.map((p) => ({
        world_id: DEMO_WORLD_ID,
        owner_id: DEMO_OWNER_ID,
        event_id: newEvent.id,
        character_id: p.character_id,
        role: p.role,
      }))
    );

    if (partErr) {
      throw new Error(`Failed to insert participants: ${partErr.message}`);
    }

    const bundle = await fetchWorldBundleById(admin, DEMO_WORLD_ID, {
      demoSessionId,
    });
    return NextResponse.json(
      {
        alreadyInjected: false,
        scenario: scenarioKey,
        eventId: newEvent.id,
        bundle,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
