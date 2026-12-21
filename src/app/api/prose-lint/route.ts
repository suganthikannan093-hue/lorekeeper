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
import { isBedrockAuthOrPolicyError } from "@/lib/canon-schema";
import {
  DEMO_OWNER_ID,
  DEMO_SESSION_HEADER,
  DEMO_WORLD_ID,
  parseDemoSessionId,
} from "@/lib/demo-scenarios";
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

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractTagsFromProse(prose: string): string[] {
  const tags: string[] = [];
  if (/\b(artillery|cannon|cannons|bombard|shelling|mortar|howitzer)\b/i.test(prose)) {
    tags.push("artillery");
  }
  if (/\b(siege|besiege|barricade|storm the walls)\b/i.test(prose)) {
    tags.push("siege");
  }
  if (/\b(battle|combat|skirmish|ambush|vanguard|strike|sword|blades)\b/i.test(prose)) {
    tags.push("combat");
  }
  if (/\b(treaty|pact|banquet|accord|truce|diplomatic|envoy|negotiate)\b/i.test(prose)) {
    tags.push("diplomacy");
  }
  if (/\b(spy|espionage|smuggle|secret channel|assassin)\b/i.test(prose)) {
    tags.push("espionage");
  }
  return Array.from(new Set(tags));
}

function extractSceneDeterministically(
  prose: string,
  bundle: WorldBundle
): ExtractedScene {
  const latestYear =
    bundle.events.reduce((max, ev) => Math.max(max, ev.year), 400) || 400;

  // 1. Extract year from patterns like "Year 406", "AS 405", or standalone 3-4 digit year
  const eraEscaped = escapeRegExp(bundle.world.era_label || "Year");
  const explicitYearMatch =
    prose.match(new RegExp(`(?:year|${eraEscaped}|yr)\\s+(\\d{1,4})`, "i")) ??
    prose.match(/\bin\s+(\d{3,4})\b/i) ??
    prose.match(/\b(\d{3,4})\b/);

  const year = explicitYearMatch
    ? Math.max(1, Math.min(9999, Number.parseInt(explicitYearMatch[1], 10)))
    : latestYear + 1;

  // 2. Match location by #Location tag, full name, or distinctive tokens (>= 5 chars)
  const lowerProse = prose.toLowerCase();
  let matchedLocationId: string | null = null;
  for (const loc of bundle.locations) {
    const hashSlug = loc.name.toLowerCase().replace(/\s+/g, "");
    if (
      lowerProse.includes(`#${hashSlug}`) ||
      lowerProse.includes(loc.name.toLowerCase())
    ) {
      matchedLocationId = loc.id;
      break;
    }
    const tokens = loc.name
      .split(/\s+/)
      .filter(
        (t) =>
          t.length >= 5 &&
          !["citadel", "basin", "sanctuary", "foundry"].includes(t.toLowerCase())
      );
    if (
      tokens.some((tok) =>
        new RegExp(`(?:#|\\b)${escapeRegExp(tok)}\\b`, "i").test(prose)
      )
    ) {
      matchedLocationId = loc.id;
      break;
    }
  }

  // 3. Match characters by @Character tag, full name, or distinctive personal name tokens
  const titleNoise = new Set([
    "lord",
    "lady",
    "elder",
    "general",
    "captain",
    "archon",
    "magister",
    "envoy",
    "high",
    "master",
  ]);
  const matchedParticipants: Array<{ character_id: string; role: string }> = [];
  for (const char of bundle.characters) {
    const atSlug = char.name.toLowerCase().replace(/\s+/g, "");
    const fullHit =
      lowerProse.includes(`@${atSlug}`) ||
      lowerProse.includes(char.name.toLowerCase());
    const nameParts = char.name
      .split(/\s+/)
      .filter((p) => p.length >= 4 && !titleNoise.has(p.toLowerCase()));
    const partHit = nameParts.some((part) =>
      new RegExp(`(?:@|\\b)${escapeRegExp(part)}\\b`, "i").test(prose)
    );
    if (fullHit || partHit) {
      let role = "Scene Participant";
      if (/cannon|artillery|bombard|shell|siege|strike|attack/i.test(prose)) {
        role = "Combatant / Commander";
      } else if (/toast|banquet|feast|gala|pact|treaty|accord|signed/i.test(prose)) {
        role = "Envoy / Attendee";
      }
      matchedParticipants.push({ character_id: char.id, role });
    }
  }

  // 4. Flashback detection
  const isFlashback = /\b(flashback|memory of|remembered|recalled|years earlier)\b/i.test(
    prose
  );

  // 5. Category & tag inference
  const eventTags = extractTagsFromProse(prose);
  let category: ExtractedScene["category"] = "Historical";
  if (/\b(battle|siege|cannon|artillery|bombard|army|vanguard|ambush|attack)\b/i.test(prose)) {
    category = "Battle";
  } else if (/\b(treaty|pact|banquet|toast|accord|truce|diplomatic|gala|envoy)\b/i.test(prose)) {
    category = "Diplomatic";
  } else if (/\b(assassinat|coup|council|senate|vote|throne)\b/i.test(prose)) {
    category = "Political";
  } else if (/\b(oath|festival|ceremony|temple|sanctuary)\b/i.test(prose)) {
    category = "Cultural";
  } else if (/\b(foundry|forge|barge|shipyard|mine)\b/i.test(prose)) {
    category = "Industrial";
  }

  // 6. Clean title
  const locName = bundle.locations.find((l) => l.id === matchedLocationId)?.name;
  const title = locName
    ? `Draft: ${category} Scene at ${locName} (${bundle.world.era_label} ${year})`
    : `Draft: Extracted Scene (${bundle.world.era_label} ${year})`;

  return {
    title,
    year,
    category,
    location_id: matchedLocationId,
    event_tags: eventTags,
    is_flashback: isFlashback,
    participants: matchedParticipants,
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
    process.env.AI_MODEL_ID ||
    process.env.BEDROCK_MODEL_ID ||
    DEFAULT_BEDROCK_MODEL_ID;

  // Respect env override and circuit breaker so prose-lint never stalls on doomed Bedrock calls
  if (!region || !isBedrockEnabledByEnv() || getBedrockCircuitState().open) {
    return {
      scene: extractSceneDeterministically(prose, bundle),
      source: "deterministic_parser",
    };
  }

  const validCharIds = new Set(bundle.characters.map((c) => c.id));
  const validLocIds = new Set(bundle.locations.map((l) => l.id));

  const catalog = {
    world: bundle.world.name,
    era_label: bundle.world.era_label,
    locations: bundle.locations.map((l) => ({
      id: l.id,
      name: l.name,
      region: l.region,
      destroyed_year: l.destroyed_year,
    })),
    characters: bundle.characters.map((c) => ({
      id: c.id,
      name: c.name,
      title: c.title,
      death_year: c.death_year,
      vow_forbids: c.vow_forbids ?? null,
    })),
  };

  try {
    const client = new BedrockRuntimeClient({
      region,
      credentials: fromNodeProviderChain(),
    });

    const resp = await client.send(
      new ConverseCommand({
        modelId,
        system: [
          {
            text: "You are LoreKeeper's Scene Extractor. Convert an author's raw narrative prose into a structured Lore Event using ONLY exact UUIDs from the provided world catalog. Always call the `extract_story_scene` tool.",
          },
        ],
        messages: [
          {
            role: "user",
            content: [
              {
                text: `WORLD CATALOG (JSON):\n${JSON.stringify(catalog)}\n\nAUTHOR PROSE TO EXTRACT:\n${prose}`,
              },
            ],
          },
        ],
        toolConfig: SCENE_EXTRACTOR_TOOL_CONFIG,
        inferenceConfig: { maxTokens: 900, temperature: 0.0 },
      })
    );

    const blocks = resp.output?.message?.content ?? [];
    const toolBlock = blocks.find((b) => b.toolUse?.name === "extract_story_scene");
    const parsed = ExtractedSceneSchema.safeParse(toolBlock?.toolUse?.input);

    if (parsed.success) {
      const mergedTags = Array.from(
        new Set([
          ...parsed.data.event_tags.map((t) => t.toLowerCase()),
          ...extractTagsFromProse(prose),
        ])
      );
      const sanitized: ExtractedScene = {
        ...parsed.data,
        title: parsed.data.title.startsWith("Draft:")
          ? parsed.data.title
          : `Draft: ${parsed.data.title}`,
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
      tripBedrockCircuit(
        "Amazon Nova Converse implemented; model invocation restricted on this AWS deployment (auto-paused for instant SQL checks)."
      );
    }
  }

  return {
    scene: extractSceneDeterministically(prose, bundle),
    source: "deterministic_parser",
  };
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`prose-lint:${ip}`, 15, 60_000);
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
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { worldId, prose } = parsed.data;
    const requestedSessionId = parseDemoSessionId(
      req.headers.get(DEMO_SESSION_HEADER)
    );
    const admin = createServiceServerClient();
    const bundle = await fetchWorldBundleById(admin, worldId, {
      demoSessionId: worldId === DEMO_WORLD_ID ? requestedSessionId : null,
    });
    if (!bundle) {
      return NextResponse.json({ error: "World not found" }, { status: 404 });
    }

    const demoSessionId = bundle.world.is_demo ? requestedSessionId : null;

    let ownerId = DEMO_OWNER_ID;
    if (!bundle.world.is_demo) {
      const { user } = await getServerSessionUser();
      if (!user || user.id !== bundle.world.owner_id) {
        return NextResponse.json(
          { error: "Sign in as the owner of this world to extract & lint scenes." },
          { status: 403 }
        );
      }
      ownerId = user.id;
    }

    const { scene, source: extractionSource } = await extractSceneWithBedrock(
      prose,
      bundle
    );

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

    const createdEvent = insertRes.data;
    if (insertRes.error || !createdEvent) {
      throw new Error(
        insertRes.error?.message ?? "Failed to save extracted draft event"
      );
    }

    if (scene.participants.length > 0) {
      const seen = new Set<string>();
      const uniqueParts = scene.participants.filter((p) => {
        if (seen.has(p.character_id)) return false;
        seen.add(p.character_id);
        return true;
      });
      await admin.from("event_participants").insert(
        uniqueParts.map((p) => ({
          world_id: worldId,
          owner_id: ownerId,
          event_id: createdEvent.id,
          character_id: p.character_id,
          role: p.role,
        }))
      );
    }

    const bundleWithDraft = await fetchWorldBundleById(admin, worldId, {
      demoSessionId,
    });
    if (!bundleWithDraft) {
      throw new Error("Failed reloading world after prose extraction");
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
          eventId: createdEvent.id,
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
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
