import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createServiceServerClient,
  getServerSessionUser,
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

const CreateRuleSchema = z
  .object({
    worldId: z.string().uuid().default(DEMO_WORLD_ID),
    name: z.string().trim().min(4, "Rule name must be at least 4 characters.").max(140),
    rule_type: z.enum([
      "character_forbids_location",
      "character_forbids_tag",
      "location_forbids_tag",
    ]),
    subject_character_id: z.string().uuid().nullable().optional(),
    target_location_id: z.string().uuid().nullable().optional(),
    forbidden_tag: z.string().trim().min(2).max(32).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.rule_type === "character_forbids_location") {
      if (!val.subject_character_id || !val.target_location_id) {
        ctx.addIssue({
          code: "custom",
          message: "Select both a character and a forbidden location.",
        });
      }
    } else if (val.rule_type === "character_forbids_tag") {
      if (!val.subject_character_id || !val.forbidden_tag) {
        ctx.addIssue({
          code: "custom",
          message: "Select a character and enter a forbidden action tag.",
        });
      }
    } else if (val.rule_type === "location_forbids_tag") {
      if (!val.target_location_id || !val.forbidden_tag) {
        ctx.addIssue({
          code: "custom",
          message: "Select a location and enter a forbidden action tag.",
        });
      }
    }
  });

function isMissingRulesTableError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes("canon_rules") &&
    (lower.includes("does not exist") ||
      lower.includes("schema cache") ||
      lower.includes("not found"))
  );
}

export async function GET(req: NextRequest) {
  try {
    const worldId = req.nextUrl.searchParams.get("worldId") || DEMO_WORLD_ID;
    const requestedSessionId = parseDemoSessionId(
      req.headers.get(DEMO_SESSION_HEADER)
    );
    const admin = createServiceServerClient();

    const { data: world } = await admin
      .from("worlds")
      .select("id, owner_id, is_demo")
      .eq("id", worldId)
      .maybeSingle();

    if (!world) {
      return NextResponse.json({ error: "World not found." }, { status: 404 });
    }

    if (!world.is_demo) {
      const { user } = await getServerSessionUser();
      if (!user || user.id !== world.owner_id) {
        return NextResponse.json(
          { error: "Sign in as the owner of this world to view custom rules." },
          { status: 403 }
        );
      }
    }

    const res = await admin
      .from("canon_rules")
      .select("*")
      .eq("world_id", worldId)
      .eq("is_active", true)
      .order("created_at", { ascending: true });

    if (res.error) {
      if (isMissingRulesTableError(res.error.message ?? "")) {
        return NextResponse.json({ rules: [], pendingMigration: true });
      }
      console.error("[demo/rules GET] error:", res.error);
      return NextResponse.json(
        { error: "Could not load custom canon rules." },
        { status: 500 }
      );
    }

    const demoSessionId = world.is_demo ? requestedSessionId : null;
    const rules = (res.data ?? []).filter(
      (r: { demo_session_id?: string | null }) =>
        !demoSessionId ||
        r.demo_session_id === null ||
        r.demo_session_id === demoSessionId
    );

    return NextResponse.json({ rules });
  } catch (err) {
    console.error("[demo/rules GET] unexpected:", err);
    return NextResponse.json(
      { error: "Could not load custom canon rules." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`demo-rules:${ip}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const raw = await req.json().catch(() => ({}));
    const parsed = CreateRuleSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid custom canon rule.",
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const requestedSessionId = parseDemoSessionId(
      req.headers.get(DEMO_SESSION_HEADER)
    );
    const admin = createServiceServerClient();

    const { data: world } = await admin
      .from("worlds")
      .select("id, owner_id, is_demo")
      .eq("id", input.worldId)
      .maybeSingle();

    if (!world) {
      return NextResponse.json({ error: "World not found." }, { status: 404 });
    }

    let ownerId = DEMO_OWNER_ID;
    if (!world.is_demo) {
      const { user } = await getServerSessionUser();
      if (!user || user.id !== world.owner_id) {
        return NextResponse.json(
          { error: "Sign in as the owner of this world to create custom rules." },
          { status: 403 }
        );
      }
      ownerId = user.id;
    }

    const demoSessionId = world.is_demo ? requestedSessionId : null;

    const payload = {
      world_id: input.worldId,
      owner_id: ownerId,
      demo_session_id: demoSessionId,
      name: input.name,
      rule_type: input.rule_type,
      subject_character_id: input.subject_character_id ?? null,
      target_location_id: input.target_location_id ?? null,
      forbidden_tag: input.forbidden_tag
        ? input.forbidden_tag.trim().toLowerCase()
        : null,
      is_active: true,
    };

    const insertRes = await admin
      .from("canon_rules")
      .insert(payload)
      .select()
      .single();

    if (insertRes.error) {
      if (isMissingRulesTableError(insertRes.error.message ?? "")) {
        return NextResponse.json(
          {
            error:
              "Custom canon rules require the latest database migration to be applied.",
            pendingMigration: true,
          },
          { status: 503 }
        );
      }
      console.error("[demo/rules POST] error:", insertRes.error);
      return NextResponse.json(
        { error: "Could not save your custom canon rule. Please try again." },
        { status: 500 }
      );
    }

    const bundle = await fetchWorldBundleById(admin, input.worldId, {
      demoSessionId,
    });

    return NextResponse.json(
      { rule: insertRes.data, bundle },
      { status: 201 }
    );
  } catch (err) {
    console.error("[demo/rules POST] unexpected:", err);
    return NextResponse.json(
      { error: "Could not save your custom canon rule. Please try again." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    const worldId = req.nextUrl.searchParams.get("worldId") || DEMO_WORLD_ID;
    if (!id) {
      return NextResponse.json(
        { error: "Missing rule id." },
        { status: 400 }
      );
    }

    const requestedSessionId = parseDemoSessionId(
      req.headers.get(DEMO_SESSION_HEADER)
    );
    const admin = createServiceServerClient();

    const { data: world } = await admin
      .from("worlds")
      .select("id, owner_id, is_demo")
      .eq("id", worldId)
      .maybeSingle();

    if (!world) {
      return NextResponse.json({ error: "World not found." }, { status: 404 });
    }

    if (!world.is_demo) {
      const { user } = await getServerSessionUser();
      if (!user || user.id !== world.owner_id) {
        return NextResponse.json(
          { error: "Sign in as the owner of this world to delete rules." },
          { status: 403 }
        );
      }
    }

    const demoSessionId = world.is_demo ? requestedSessionId : null;
    let delQ = admin
      .from("canon_rules")
      .delete()
      .eq("id", id)
      .eq("world_id", worldId);

    if (demoSessionId) {
      delQ = delQ.eq("demo_session_id", demoSessionId);
    }

    const delRes = await delQ;
    if (delRes.error) {
      console.error("[demo/rules DELETE] error:", delRes.error);
      return NextResponse.json(
        { error: "Could not delete that custom rule. Please retry." },
        { status: 500 }
      );
    }

    const bundle = await fetchWorldBundleById(admin, worldId, {
      demoSessionId,
    });

    return NextResponse.json({ deleted: true, bundle });
  } catch (err) {
    console.error("[demo/rules DELETE] unexpected:", err);
    return NextResponse.json(
      { error: "Could not delete that custom rule. Please retry." },
      { status: 500 }
    );
  }
}
