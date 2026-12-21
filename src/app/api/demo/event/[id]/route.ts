import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceServerClient } from "@/lib/amplify-server";
import {
  DEMO_SESSION_HEADER,
  DEMO_WORLD_ID,
  isSeededDemoEventId,
  parseDemoSessionId,
} from "@/lib/demo-scenarios";
import { checkRateLimit } from "@/lib/rate-limit";
import { fetchWorldBundleById } from "@/lib/world-data";
import { syncTitleYear } from "@/lib/event-title";

const UpdateDemoEventSchema = z.object({
  year: z.number().int().min(1).max(9999).optional(),
  location_id: z.string().uuid().nullable().optional(),
  event_tags: z
    .array(z.string().trim().min(1).max(32))
    .max(10)
    .optional(),
  is_flashback: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`demo-event-patch:${ip}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const { id } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return NextResponse.json({ error: "Invalid event ID" }, { status: 400 });
    }

    if (isSeededDemoEventId(id)) {
      return NextResponse.json(
        {
          error:
            "Seeded canon events in The Shattered Reach are protected. Edit one of your own sandbox draft events instead.",
        },
        { status: 403 }
      );
    }

    const raw = await req.json().catch(() => ({}));
    const parsed = UpdateDemoEventSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid draft event update", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const demoSessionId = parseDemoSessionId(req.headers.get(DEMO_SESSION_HEADER));
    const admin = createServiceServerClient();

    const { data: existing, error: fetchErr } = await admin
      .from("events")
      .select("*")
      .eq("id", id)
      .eq("world_id", DEMO_WORLD_ID)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: "Draft event not found" }, { status: 404 });
    }

    const existingSessionId =
      "demo_session_id" in existing
        ? (existing as { demo_session_id?: string | null }).demo_session_id
        : null;

    if (existingSessionId && demoSessionId && existingSessionId !== demoSessionId) {
      return NextResponse.json(
        { error: "This draft event belongs to another sandbox session." },
        { status: 403 }
      );
    }

    const updatePayload: Record<string, unknown> = {};
    if (typeof parsed.data.year === "number") {
      updatePayload.year = parsed.data.year;
      // Keep a year tag embedded in the draft title (e.g. "(AS 405)") in sync with the edited year
      const currentTitle = (existing as { title?: unknown }).title;
      const currentYear = (existing as { year?: unknown }).year;
      if (typeof currentTitle === "string" && typeof currentYear === "number") {
        const syncedTitle = syncTitleYear(currentTitle, currentYear, parsed.data.year);
        if (syncedTitle !== currentTitle) updatePayload.title = syncedTitle;
      }
    }
    if (parsed.data.location_id !== undefined) {
      updatePayload.location_id = parsed.data.location_id;
    }
    if (typeof parsed.data.is_flashback === "boolean") {
      updatePayload.is_flashback = parsed.data.is_flashback;
    }
    if (parsed.data.event_tags !== undefined) {
      updatePayload.event_tags = Array.from(
        new Set(parsed.data.event_tags.map((t) => t.trim().toLowerCase()).filter(Boolean))
      );
    }

    if (Object.keys(updatePayload).length === 0) {
      return NextResponse.json(
        { error: "No editable fields provided" },
        { status: 400 }
      );
    }

    let updateRes = await admin
      .from("events")
      .update(updatePayload)
      .eq("id", id)
      .select()
      .single();

    if (
      updateRes.error &&
      "event_tags" in updatePayload &&
      String(updateRes.error.message ?? "").toLowerCase().includes("event_tags")
    ) {
      const { event_tags: _ignored, ...fallbackPayload } = updatePayload;
      void _ignored;
      updateRes = await admin
        .from("events")
        .update(fallbackPayload)
        .eq("id", id)
        .select()
        .single();
    }

    if (updateRes.error || !updateRes.data) {
      throw new Error(updateRes.error?.message ?? "Failed to update draft event");
    }

    const bundle = await fetchWorldBundleById(admin, DEMO_WORLD_ID, {
      demoSessionId,
    });

    return NextResponse.json({
      updated: true,
      event: updateRes.data,
      bundle,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
