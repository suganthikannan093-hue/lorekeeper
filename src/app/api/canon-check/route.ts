import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createServiceServerClient,
  getServerSessionUser,
} from "@/lib/amplify-server";
import { runHybridCanonLinter } from "@/lib/canon-linter";
import {
  DEMO_OWNER_ID,
  DEMO_SESSION_HEADER,
  DEMO_WORLD_ID,
  parseDemoSessionId,
} from "@/lib/demo-scenarios";
import { checkRateLimit } from "@/lib/rate-limit";
import { fetchWorldBundleById } from "@/lib/world-data";

const CanonCheckRequestSchema = z.object({
  worldId: z.string().uuid().default(DEMO_WORLD_ID),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`canon-check:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const raw = await req.json().catch(() => ({}));
    const parsed = CanonCheckRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid worldId", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { worldId } = parsed.data;
    const requestedSessionId = parseDemoSessionId(
      req.headers.get(DEMO_SESSION_HEADER)
    );
    const admin = createServiceServerClient();
    const initialBundle = await fetchWorldBundleById(admin, worldId, {
      demoSessionId: worldId === DEMO_WORLD_ID ? requestedSessionId : null,
    });

    if (!initialBundle) {
      return NextResponse.json({ error: "World not found" }, { status: 404 });
    }

    const demoSessionId = initialBundle.world.is_demo ? requestedSessionId : null;

    // Authorize: either public demo world OR signed-in owner of this world
    let ownerId = DEMO_OWNER_ID;
    if (!initialBundle.world.is_demo) {
      const { user } = await getServerSessionUser();
      if (!user || user.id !== initialBundle.world.owner_id) {
        return NextResponse.json(
          { error: "Sign in as the owner of this world to run Canon Check." },
          { status: 403 }
        );
      }
      ownerId = user.id;
    }

    const result = await runHybridCanonLinter({
      client: admin,
      bundle: initialBundle,
      ownerId,
      demoSessionId,
    });

    const updatedBundle = await fetchWorldBundleById(admin, worldId, {
      demoSessionId,
    });

    return NextResponse.json({
      result,
      bundle: updatedBundle,
    });
  } catch (err) {
    console.error("[api/canon-check] error:", err);
    return NextResponse.json(
      { error: "Canon Check could not complete right now. Please try again." },
      { status: 500 }
    );
  }
}
