import { NextRequest, NextResponse } from "next/server";
import {
  BedrockRuntimeClient,
  ConverseCommand,
  type ToolConfiguration,
} from "@aws-sdk/client-bedrock-runtime";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { z } from "zod";
import {
  createServiceServerClient,
  getServerSessionUser,
} from "@/lib/amplify-server";
import {
  DEFAULT_BEDROCK_MODEL_ID,
  getBedrockCircuitState,
  isBedrockEnabledByEnv,
  runHybridCanonLinter,
  tripBedrockCircuit,
} from "@/lib/canon-linter";
import {
  BEDROCK_SKIPPED_MESSAGE,
  isBedrockAuthOrPolicyError,
} from "@/lib/canon-schema";
import {
  DEMO_OWNER_ID,
  DEMO_SESSION_HEADER,
  DEMO_WORLD_ID,
  isSeededDemoEventId,
  parseDemoSessionId,
} from "@/lib/demo-scenarios";
import { extractSceneFromProse } from "@/lib/prose-extract";
import { checkRateLimit } from "@/lib/rate-limit";
import type { WorldBundle } from "@/lib/types";
import { fetchWorldBundleById } from "@/lib/world-data";

const ProseLintRequestSchema = z.object({
  worldId: z.string().uuid().default(DEMO_WORLD_ID),
  prose: z
    .string()
    .trim()
    .min(15, "Paste at least 15 characters of story prose.")
    .max(3000),
  replaceEventId: z.string().uuid().nullable().optional(),
});

const ExtractedSceneSchema = z.object({
  title: z.string().min(3).max(140),
  year: z.number().int().min(1).max(9999),
  category: z
    .enum(["Battle", "Diplomatic", "Political", "Cultural", "Industrial", "Historical"])
    .catch("Historical"),
  location_id: z.string().nullable().optional(),
  event_tags: z.array(z.string().trim().min(1).max(32)).max(10).default([]),
  is_flashback: z.boolean().default(false),
  participants: z
    .array(
      z.object({
        character_id: z.string(),
        role: z.string().min(1).max(60).default("Participant"),
      })
    )
    .default([]),
});

type ExtractedScene = z.infer<typeof ExtractedSceneSchema>;

const SCENE_EXTRACTOR_TOOL_CONFIG: ToolConfiguration = {
  tools: [
    {
      toolSpec: {
        name: "extract_story_scene",
        description:
          "Extract a structured relational Lore Event (title, year, location UUID, event_tags, participating character UUIDs and roles, and flashback status) from a raw prose passage written by an author.",
        inputSchema: {
          json: {
            type: "object",
            properties: {
              title: {
                type: "string",
                description:
                  "Concise draft event title starting with 'Draft: ' (e.g., 'Draft: Midnight Pact at Khazara').",
              },
              year: {
                type: "integer",
                description:
                  "Numeric year mentioned in the passage. If omitted, infer the next year after the latest canon event.",
              },
              category: {
                type: "string",
                enum: [
                  "Battle",
                  "Diplomatic",
                  "Political",
                  "Cultural",
                  "Industrial",
                  "Historical",
                ],
              },
              location_id: {
                type: "string",
                description:
                  "Exact UUID of the matching location from the provided world catalog, or omit if none matches.",
              },
              event_tags: {
                type: "array",
                items: { type: "string" },
                description:
                  "Short lowercase tags describing actions (e.g., 'artillery', 'siege', 'combat', 'diplomacy', 'espionage').",
              },
              is_flashback: {
                type: "boolean",
                description:
                  "True ONLY if the prose explicitly frames the scene as a flashback, memory, or historical recounting.",
              },
              participants: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    character_id: {
                      type: "string",
                      description: "Exact UUID of a character from the provided world catalog.",
                    },
                    role: {
                      type: "string",
                      description:
                        "Short role in this scene (e.g., 'Commander', 'Host', 'Artillery Director').",
                    },
                  },
                  required: ["character_id", "role"],
                },
              },
            },
            required: ["title", "year", "category", "is_flashback", "participants"],
          },
        },
      },
    },
  ],
  toolChoice: {
    tool: {
      name: "extract_story_scene",
    },
  },
};

function deterministicFallback(prose: string, bundle: WorldBundle): ExtractedScene {
  const extracted = extractSceneFromProse(prose, {
    era_label: bundle.world.era_label,
    locations: bundle.locations,
    characters: bundle.characters,
    events: bundle.events,
  });
  return {
    title: extracted.title,
    year: extracted.year,
    category: extracted.category,
    location_id: extracted.location_id,
    event_tags: extracted.event_tags,
    is_flashback: extracted.is_flashback,
    participants: extracted.participants.map((p) => ({
      character_id: p.character_id,
      role: p.role,
    })),
  };
}

async function extractSceneWithBedrock(
  prose: string,
  bundle: WorldBundle
): Promise<{
  scene: ExtractedScene;
  source: "bedrock_tool_calling" | "deterministic_parser";
}> {
  const region = process.env.BEDROCK_REGION || process.env.AWS_REGION;
  const modelId =
    process.env.BEDROCK_MODEL_ID ||
    process.env.AI_MODEL_ID ||
    DEFAULT_BEDROCK_MODEL_ID;

  if (!region || !isBedrockEnabledByEnv() || getBedrockCircuitState().open) {
    return {
      scene: deterministicFallback(prose, bundle),
      source: "deterministic_parser",
    };
  }

  const catalog = {
    world: { name: bundle.world.name, era_label: bundle.world.era_label },
    locations: bundle.locations.map((l) => ({
      id: l.id,
      name: l.name,
      status: l.status,
      destroyed_year: l.destroyed_year,
    })),
    characters: bundle.characters.map((c) => ({
      id: c.id,
      name: c.name,
      title: c.title,
      status: c.status,
      death_year: c.death_year,
      vow_forbids: c.vow_forbids ?? null,
    })),
    latest_event_year: bundle.events.reduce((m, e) => Math.max(m, e.year), 400),
  };

  try {
    const client = new BedrockRuntimeClient({
      region,
      credentials: fromNodeProviderChain(),
    });

    const response = await client.send(
      new ConverseCommand({
        modelId,
        inferenceConfig: { maxTokens: 900, temperature: 0 },
        toolConfig: SCENE_EXTRACTOR_TOOL_CONFIG,
        messages: [
          {
            role: "user",
            content: [
              {
                text: [
                  "Extract a structured Lore Event from the author's prose passage below using ONLY exact UUIDs from the world catalog.",
                  "Also extract short lowercase event_tags (e.g., artillery, siege, combat, diplomacy, espionage) that match actions in the passage.",
                  "WORLD CATALOG:",
                  JSON.stringify(catalog),
                  "",
                  "AUTHOR PROSE PASSAGE:",
                  prose,
                ].join("\n"),
              },
            ],
          },
        ],
      })
    );

    const blocks = response.output?.message?.content ?? [];
    let toolInput: unknown = null;
    for (const block of blocks) {
      if (block.toolUse?.name === "extract_story_scene") {
        toolInput = block.toolUse.input;
        break;
      }
    }

    const parsed = ExtractedSceneSchema.safeParse(toolInput);
    if (parsed.success) {
      const validLocIds = new Set(bundle.locations.map((l) => l.id));
      const validCharIds = new Set(bundle.characters.map((c) => c.id));
      const det = deterministicFallback(prose, bundle);
      const mergedTags = Array.from(
        new Set([
          ...parsed.data.event_tags.map((t) => t.toLowerCase()),
          ...det.event_tags,
        ])
      );
      const sanitized: ExtractedScene = {
        ...parsed.data,
        location_id:
          parsed.data.location_id && validLocIds.has(parsed.data.location_id)
            ? parsed.data.location_id
            : null,
        event_tags: mergedTags,
        participants: parsed.data.participants.filter((p) =>
          validCharIds.has(p.character_id)
        ),
      };
      return { scene: sanitized, source: "bedrock_tool_calling" };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (isBedrockAuthOrPolicyError(msg)) {
      tripBedrockCircuit(BEDROCK_SKIPPED_MESSAGE);
    }
  }

  return {
    scene: deterministicFallback(prose, bundle),
    source: "deterministic_parser",
  };
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`prose-lint:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const raw = await req.json().catch(() => ({}));
    const parsed = ProseLintRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please paste a story passage (15–3000 characters).",
        },
        { status: 400 }
      );
    }

    const { worldId, prose, replaceEventId } = parsed.data;
    const requestedSessionId = parseDemoSessionId(
      req.headers.get(DEMO_SESSION_HEADER)
    );
    const admin = createServiceServerClient();
    const bundle = await fetchWorldBundleById(admin, worldId, {
      demoSessionId: worldId === DEMO_WORLD_ID ? requestedSessionId : null,
    });
    if (!bundle) {
      return NextResponse.json({ error: "World not found." }, { status: 404 });
    }

    const demoSessionId = bundle.world.is_demo ? requestedSessionId : null;

    let ownerId = DEMO_OWNER_ID;
    if (!bundle.world.is_demo) {
      const { user } = await getServerSessionUser();
      if (!user || user.id !== bundle.world.owner_id) {
        return NextResponse.json(
          { error: "Sign in as the owner of this world to compile draft prose." },
          { status: 403 }
        );
      }
      ownerId = user.id;
    }

    const { scene, source: extractionSource } = await extractSceneWithBedrock(
      prose,
      bundle
    );

    let savedEventId: string | null = null;

    // If editing an existing session draft, update it in place so repeated prose compiles don't pile up duplicates
    if (replaceEventId && !isSeededDemoEventId(replaceEventId)) {
      const existing = bundle.events.find(
        (e) =>
          e.id === replaceEventId &&
          !e.is_published &&
          (!demoSessionId || e.demo_session_id === demoSessionId)
      );
      if (existing) {
        const updatePayload: Record<string, unknown> = {
          location_id: scene.location_id ?? null,
          title: scene.title,
          year: scene.year,
          category: scene.category,
          summary: prose,
          event_tags: scene.event_tags,
          is_flashback: scene.is_flashback,
        };
        const updRes = await admin
          .from("events")
          .update(updatePayload)
          .eq("id", existing.id)
          .eq("world_id", worldId);
        if (!updRes.error) {
          savedEventId = existing.id;
          await admin
            .from("event_participants")
            .delete()
            .eq("event_id", existing.id);
        }
      }
    }

    if (!savedEventId) {
      const basePayload: Record<string, unknown> = {
        world_id: worldId,
        owner_id: ownerId,
        location_id: scene.location_id ?? null,
        title: scene.title,
        year: scene.year,
        category: scene.category,
        summary: prose,
        event_tags: scene.event_tags,
        is_flashback: scene.is_flashback,
        is_published: false,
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
        }
      }

      if (insertRes.error || !insertRes.data) {
        console.error("[api/prose-lint] insert error:", insertRes.error);
        return NextResponse.json(
          { error: "Could not save your draft scene right now. Please try again." },
          { status: 500 }
        );
      }
      savedEventId = insertRes.data.id;
    }

    if (scene.participants.length > 0 && savedEventId) {
      const seen = new Set<string>();
      const uniqueParts = scene.participants.filter((p) => {
        if (seen.has(p.character_id)) return false;
        seen.add(p.character_id);
        return true;
      });
      await admin.from("event_participants").upsert(
        uniqueParts.map((p) => ({
          world_id: worldId,
          owner_id: ownerId,
          event_id: savedEventId,
          character_id: p.character_id,
          role: p.role,
        })),
        { onConflict: "event_id,character_id" }
      );
    }

    const bundleWithDraft = await fetchWorldBundleById(admin, worldId, {
      demoSessionId,
    });
    if (!bundleWithDraft) {
      return NextResponse.json(
        { error: "Could not reload world after compiling prose." },
        { status: 500 }
      );
    }

    const result = await runHybridCanonLinter({
      client: admin,
      bundle: bundleWithDraft,
      ownerId,
      demoSessionId,
    });

    const finalBundle = await fetchWorldBundleById(admin, worldId, {
      demoSessionId,
    });
    const charNameById = new Map(bundle.characters.map((c) => [c.id, c.name]));
    const locName =
      bundle.locations.find((l) => l.id === scene.location_id)?.name ?? null;

    return NextResponse.json(
      {
        extractionSource,
        extracted: {
          eventId: savedEventId,
          title: scene.title,
          year: scene.year,
          category: scene.category,
          eventTags: scene.event_tags,
          locationName: locName,
          participantNames: scene.participants
            .map((p) => charNameById.get(p.character_id))
            .filter(Boolean),
          isFlashback: scene.is_flashback,
        },
        result,
        bundle: finalBundle,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[api/prose-lint] unexpected error:", err);
    return NextResponse.json(
      { error: "Prose compilation could not complete right now. Please try again." },
      { status: 500 }
    );
  }
}
