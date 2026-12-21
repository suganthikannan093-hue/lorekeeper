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

    // Strictly idempotent per (scenario, demo_session_id)
    let existingQuery = admin
      .from("events")
      .select("id")
      .eq("world_id", DEMO_WORLD_ID)
      .eq("title", scenario.event.title)
      .limit(1);
    if (demoSessionId) {
      existingQuery = existingQuery.eq("demo_session_id", demoSessionId);
    } else {
      existingQuery = existingQuery.is("demo_session_id", null);
    }

    let existingRes = await existingQuery;
    if (
      existingRes.error &&
      String(existingRes.error.message ?? "").toLowerCase().includes("demo_session_id")
    ) {
      existingRes = await admin
        .from("events")
        .select("id")
        .eq("world_id", DEMO_WORLD_ID)
        .eq("title", scenario.event.title)
        .limit(1);
    }

    const existingRow = existingRes.data?.[0];
    if (existingRow) {
      const bundle = await fetchWorldBundleById(admin, DEMO_WORLD_ID, {
        demoSessionId,
      });
      return NextResponse.json({
        alreadyInjected: true,
        scenario: scenarioKey,
        eventId: existingRow.id,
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
      console.error("[demo/inject] Failed inserting scenario event:", insertRes.error);
      return NextResponse.json(
        { error: "Could not load that sample scenario right now. Please try again." },
        { status: 500 }
      );
    }

    const { error: partErr } = await admin
      .from("event_participants")
      .upsert(
        scenario.participants.map((p) => ({
          world_id: DEMO_WORLD_ID,
          owner_id: DEMO_OWNER_ID,
          event_id: newEvent.id,
          character_id: p.character_id,
          role: p.role,
        })),
        { onConflict: "event_id,character_id" }
      );

    if (partErr) {
      console.error("[demo/inject] Failed inserting scenario participants:", partErr);
      return NextResponse.json(
        { error: "Could not attach characters to the sample draft. Please try again." },
        { status: 500 }
      );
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
    console.error("[demo/inject] Unexpected error:", err);
    return NextResponse.json(
      { error: "Sample draft injection failed unexpectedly. Please retry." },
      { status: 500 }
    );
  }
}
