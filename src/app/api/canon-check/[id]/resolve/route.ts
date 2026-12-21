import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createServiceServerClient,
  getServerSessionUser,
} from "@/lib/amplify-server";
import {
  DEMO_SESSION_HEADER,
  isSeededDemoEventId,
  parseDemoSessionId,
} from "@/lib/demo-scenarios";
import { checkRateLimit } from "@/lib/rate-limit";
import { fetchWorldBundleById } from "@/lib/world-data";
import type { CanonCheck } from "@/lib/types";

const ResolveSchema = z.object({
  action: z
    .enum([
      "apply_suggested",
      "move_event_year",
      "mark_flashback",
      "remove_participant",
      "delete_event",
      "dismiss",
    ])
    .default("apply_suggested"),
  newYear: z.number().int().min(1).max(9999).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`canon-resolve:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const { id } = await context.params;
    const raw = await req.json().catch(() => ({}));
    const parsed = ResolveSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid resolve action", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const demoSessionId = parseDemoSessionId(req.headers.get(DEMO_SESSION_HEADER));
    const admin = createServiceServerClient();

    const { data: checkRow, error: checkErr } = await admin
      .from("canon_checks")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (checkErr || !checkRow) {
      return NextResponse.json({ error: "Finding not found" }, { status: 404 });
    }

    const finding = checkRow as CanonCheck;

    const { data: worldRow, error: worldErr } = await admin
      .from("worlds")
      .select("id, owner_id, is_demo")
      .eq("id", finding.world_id)
      .maybeSingle();

    if (worldErr || !worldRow) {
      return NextResponse.json({ error: "World not found" }, { status: 404 });
    }

    if (!worldRow.is_demo) {
      const { user } = await getServerSessionUser();
      if (!user || user.id !== worldRow.owner_id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }
    }

    const chosenAction =
      parsed.data.action === "apply_suggested"
        ? finding.suggested_fix_action
        : parsed.data.action;

    const targetEventId =
      finding.suggested_fix_payload?.event_id ?? finding.event_id;

    // Protect seeded canon events in The Shattered Reach from anonymous deletion or mutation
    if (
      worldRow.is_demo &&
      chosenAction !== "dismiss" &&
      isSeededDemoEventId(targetEventId)
    ) {
      return NextResponse.json(
        {
          error:
            "Seeded canon events in The Shattered Reach are protected and cannot be deleted or mutated. Dismiss this finding or modify your own draft event instead.",
        },
        { status: 403 }
      );
    }

    let appliedSummary = "Dismissed finding";

    if (chosenAction === "move_event_year" && targetEventId) {
      const newYear =
        parsed.data.newYear ?? finding.suggested_fix_payload?.new_year;
      if (typeof newYear === "number") {
        const { error: updErr } = await admin
          .from("events")
          .update({ year: newYear })
          .eq("id", targetEventId);
        if (updErr) throw new Error(updErr.message);
        appliedSummary = `Moved event to Year ${newYear}`;
      }
    } else if (chosenAction === "mark_flashback" && targetEventId) {
      const { error: updErr } = await admin
        .from("events")
        .update({ is_flashback: true })
        .eq("id", targetEventId);
      if (updErr) throw new Error(updErr.message);
      appliedSummary = "Marked event as Flashback";
    } else if (chosenAction === "remove_participant" && targetEventId) {
      const charId =
        finding.suggested_fix_payload?.remove_character_id ??
        finding.character_id;
      if (charId) {
        const { error: delErr } = await admin
          .from("event_participants")
          .delete()
          .eq("event_id", targetEventId)
          .eq("character_id", charId);
        if (delErr) throw new Error(delErr.message);
        appliedSummary = "Removed conflicting participant from event";
      }
    } else if (chosenAction === "delete_event" && targetEventId) {
      const { error: delErr } = await admin
        .from("events")
        .delete()
        .eq("id", targetEventId);
      if (delErr) throw new Error(delErr.message);
      appliedSummary = "Deleted conflicting draft event";
    }

    const nextStatus = chosenAction === "dismiss" ? "dismissed" : "resolved";

    if (chosenAction !== "delete_event") {
      await admin
        .from("canon_checks")
        .update({
          status: nextStatus,
          resolved_at: new Date().toISOString(),
        })
        .eq("id", finding.id);
    }

    const bundle = await fetchWorldBundleById(admin, finding.world_id, {
      demoSessionId: worldRow.is_demo ? demoSessionId : null,
    });
    return NextResponse.json({
      resolved: true,
      appliedAction: chosenAction,
      appliedSummary,
      bundle,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
