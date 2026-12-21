import { NextResponse } from "next/server";
import { createAnonServerClient } from "@/lib/amplify-server";
import { DEFAULT_BEDROCK_MODEL_ID } from "@/lib/canon-linter";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  try {
    const client = createAnonServerClient();
    const { data, error } = await client
      .from("worlds")
      .select("id, slug")
      .eq("is_demo", true)
      .limit(1);

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          database: "error",
          error: error.message,
          latencyMs: Date.now() - startedAt,
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      service: "lorekeeper",
      database: "postgresql-17",
      demoSeeded: Array.isArray(data) && data.length > 0,
      bedrockRegion: process.env.BEDROCK_REGION ?? process.env.AWS_REGION ?? "ap-southeast-2",
      bedrockModel:
        process.env.BEDROCK_MODEL_ID ?? process.env.AI_MODEL_ID ?? DEFAULT_BEDROCK_MODEL_ID,
      latencyMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        database: "unconfigured",
        error: err instanceof Error ? err.message : String(err),
        latencyMs: Date.now() - startedAt,
      },
      { status: 503 }
    );
  }
}
