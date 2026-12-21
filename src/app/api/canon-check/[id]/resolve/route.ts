import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createServiceServerClient,
  getServerSessionUser,
} from "@/lib/amplify-server";
import { EXCEPTION_REASON_LABELS } from "@/lib/canon-schema";
import {
  DEMO_SESSION_HEADER,
  isSeededDemoEventId,
  parseDemoSessionId,
} from "@/lib/demo-scenarios";
import { checkRateLimit } from "@/lib/rate-limit";
import { fetchWorldBundleById } from "@/lib/world-data";
import { syncTitleYear } from "@/lib/event-title";
import type { CanonCheck } from "@/lib/types";

const ResolveSchema = z.object({
  action: z
    .enum([
      "apply_suggested",
      "move_event_year",
      "mark_flashback",
      "remove_participant",
      "remove_event_tag",
      "mark_exception",
      "delete_event",
      "dismiss",
    ])
    .default("apply_suggested"),
  newYear: z.number().int().min(1).max(9999).optional(),
  exceptionReason: z
    .enum([
      "ghost_resurrection",
      "flashback_framing",
      "deliberate_oath_break",
      "unreliable_narrator",
    ])
    .optional(),
  exceptionNote: z.string().trim().max(200).optional(),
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
      chosenAction !== "mark_exception" &&
      isSeededDemoEventId(targetEventId)
    ) {
      return NextResponse.json(
        {
          error:
            "Seeded canon events in The Shattered Reach are protected and cannot be deleted or mutated. Record an Intentional Exception, dismiss this finding, or modify your own draft event instead.",
        },
        { status: 403 }
      );
    }

    let appliedSummary = "Dismissed finding";

    if (chosenAction === "move_event_year" && targetEventId) {
      const newYear =
        parsed.data.newYear ?? finding.suggested_fix_payload?.new_year;
      if (typeof newYear === "number") {
        // Keep a year tag embedded in the draft title (e.g. "(AS 405)") in sync with the new year
        const { data: titleRow } = await admin
          .from("events")
          .select("title, year")
          .eq("id", targetEventId)
          .maybeSingle();
        const yearUpdate: { year: number; title?: string } = { year: newYear };
        if (titleRow && typeof titleRow.title === "string") {
          const syncedTitle = syncTitleYear(
            titleRow.title,
            typeof titleRow.year === "number" ? titleRow.year : null,
            newYear
          );
          if (syncedTitle !== titleRow.title) yearUpdate.title = syncedTitle;
        }
        const { error: updErr } = await admin
          .from("events")
          .update(yearUpdate)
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
    } else if (chosenAction === "remove_event_tag" && targetEventId) {
      const tagToRemove = finding.suggested_fix_payload?.remove_tag;
      if (tagToRemove) {
        const { data: evRow, error: evErr } = await admin
          .from("events")
          .select("event_tags")
          .eq("id", targetEventId)
          .maybeSingle();

        if (!evErr && evRow) {
          const currentTags = Array.isArray((evRow as { event_tags?: string[] }).event_tags)
            ? ((evRow as { event_tags?: string[] }).event_tags as string[])
            : [];
          const nextTags = currentTags.filter(
            (t) => t.toLowerCase() !== tagToRemove.toLowerCase()
          );
          const { error: updErr } = await admin
            .from("events")
            .update({ event_tags: nextTags })
            .eq("id", targetEventId);
          if (updErr) throw new Error(updErr.message);
          appliedSummary = `Removed "${tagToRemove}" tag from draft event`;
        }
      }
    } else if (chosenAction === "mark_exception") {
      const reason = parsed.data.exceptionReason ?? "ghost_resurrection";
      const note = parsed.data.exceptionNote?.trim() || null;
      const reasonLabel = EXCEPTION_REASON_LABELS[reason] ?? reason;

      const exceptionUpdate = await admin
        .from("canon_checks")
        .update({
          status: "exception",
          exception_reason: reason,
          exception_note: note,
          resolved_at: new Date().toISOString(),
        })
        .eq("id", finding.id);

      if (exceptionUpdate.error) {
        // Pre-migration fallback: store exception metadata in suggested_fix_payload with status='dismissed'
        const mergedPayload = {
          ...(finding.suggested_fix_payload ?? {}),
          exception_reason: reason,
          ...(note ? { exception_note: note } : {}),
        };
        const fallbackUpdate = await admin
          .from("canon_checks")
          .update({
            status: "dismissed",
            suggested_fix_payload: mergedPayload,
            resolved_at: new Date().toISOString(),
          })
          .eq("id", finding.id);
        if (fallbackUpdate.error) {
          throw new Error(fallbackUpdate.error.message);
        }
      }

      appliedSummary = `Recorded Intentional Exception (${reasonLabel})`;
    } else if (chosenAction === "delete_event" && targetEventId) {
      const { error: delErr } = await admin
        .from("events")
        .delete()
        .eq("id", targetEventId);
      if (delErr) throw new Error(delErr.message);
      appliedSummary = "Deleted conflicting draft event";
    }

    if (chosenAction !== "delete_event" && chosenAction !== "mark_exception") {
      const nextStatus = chosenAction === "dismiss" ? "dismissed" : "resolved";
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
