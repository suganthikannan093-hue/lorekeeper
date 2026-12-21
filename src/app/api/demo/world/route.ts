import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createAnonServerClient,
  createServiceServerClient,
} from "@/lib/amplify-server";
import {
  DEMO_OWNER_ID,
  DEMO_SESSION_HEADER,
  DEMO_WORLD_ID,
  parseDemoSessionId,
} from "@/lib/demo-scenarios";
import { checkRateLimit } from "@/lib/rate-limit";
import { fetchWorldBundleById } from "@/lib/world-data";

export const dynamic = "force-dynamic";

const CreateDemoDraftSchema = z.object({
  title: z.string().trim().min(3).max(120),
  year: z.number().int().min(1).max(9999),
  category: z.string().trim().min(2).max(40).default("Historical"),
  location_id: z.string().uuid().nullable().optional(),
  summary: z.string().trim().min(10).max(1000),
  is_flashback: z.boolean().default(false),
  participant_ids: z.array(z.string().uuid()).max(8).default([]),
});

export async function GET(req: NextRequest) {
  try {
    const view = req.nextUrl.searchParams.get("view");
    const client = createAnonServerClient();

    // Public reader preview: strictly uses the anon PostgREST client with is_published = true
    // so PostgreSQL Row-Level Security genuinely hides all private drafts.
    if (view === "public") {
      const bundle = await fetchWorldBundleById(client, DEMO_WORLD_ID, {
        publishedOnly: true,
      });
      if (!bundle) {
        return NextResponse.json(
          { error: "Published demo world not found." },
          { status: 404 }
        );
      }
      return NextResponse.json({
        view: "public",
        rlsRole: "anon",
        bundle,
      });
    }

    const demoSessionId = parseDemoSessionId(
      req.headers.get(DEMO_SESSION_HEADER) ??
        req.nextUrl.searchParams.get("sessionId")
    );
    const bundle = await fetchWorldBundleById(client, DEMO_WORLD_ID, {
      demoSessionId,
    });

    if (!bundle) {
      return NextResponse.json(
        {
          error:
            "Demo world not found. Ensure migrations have been applied (`aws amplifygen3 local migration apply`).",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ bundle, demoSessionId });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`demo-draft:${ip}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = CreateDemoDraftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid draft event payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const demoSessionId = parseDemoSessionId(req.headers.get(DEMO_SESSION_HEADER));
    const admin = createServiceServerClient();
    const input = parsed.data;

    const basePayload = {
      world_id: DEMO_WORLD_ID,
      owner_id: DEMO_OWNER_ID,
      location_id: input.location_id ?? null,
      title: input.title,
      year: input.year,
      category: input.category,
      summary: input.summary,
      is_flashback: input.is_flashback,
      is_published: false,
    };

    let insertRes = await admin
      .from("events")
      .insert(
        (demoSessionId
          ? { ...basePayload, demo_session_id: demoSessionId }
          : basePayload) as Record<string, unknown>
      )
      .select()
      .single();

    if (
      insertRes.error &&
      demoSessionId &&
      String(insertRes.error.message ?? "").toLowerCase().includes("demo_session_id")
    ) {
      insertRes = await admin
        .from("events")
        .insert(basePayload)
        .select()
        .single();
    }

    const createdEvent = insertRes.data;
    if (insertRes.error || !createdEvent) {
      throw new Error(insertRes.error?.message ?? "Failed to create draft event");
    }

    if (input.participant_ids.length > 0) {
      const { error: partErr } = await admin.from("event_participants").insert(
        input.participant_ids.map((characterId) => ({
          world_id: DEMO_WORLD_ID,
          owner_id: DEMO_OWNER_ID,
          event_id: createdEvent.id,
          character_id: characterId,
          role: "Featured Participant",
        }))
      );
      if (partErr) {
        throw new Error(`Failed attaching participants: ${partErr.message}`);
      }
    }

    const bundle = await fetchWorldBundleById(admin, DEMO_WORLD_ID, {
      demoSessionId,
    });
    return NextResponse.json({ event: createdEvent, bundle }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
