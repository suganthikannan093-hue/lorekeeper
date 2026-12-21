import {
  BedrockRuntimeClient,
  ConverseCommand,
  type ToolConfiguration,
} from "@aws-sdk/client-bedrock-runtime";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { z } from "zod";
import type {
  BedrockToolContract,
  CanonCheck,
  CanonLinterRunResult,
  SqlFindingSummary,
  SuggestedFixPayload,
  WorldBundle,
} from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyBackendClient = any;

export const DEFAULT_BEDROCK_MODEL_ID = "global.amazon.nova-2-lite-v1:0";

interface SqlCanonRow {
  event_id: string | null;
  event_title: string | null;
  event_year: number | null;
  character_id: string | null;
  character_name: string | null;
  contradiction_type: string;
  severity: "critical" | "warning" | "info";
  title: string;
  explanation: string;
  evidence: string;
  suggested_fix_action: string;
  suggested_fix_label: string;
  suggested_fix_payload: SuggestedFixPayload;
}

const BEDROCK_CONTRADICTION_TYPES = [
  "oath_violation",
  "relationship_conflict",
  "faction_loyalty_conflict",
  "location_state_conflict",
  "causality_paradox",
  "character_motivation_clash",
  "timeline_anomaly",
] as const;

const BEDROCK_REQUIRED_FIELDS = [
  "event_id",
  "severity",
  "contradiction_type",
  "title",
  "explanation",
  "evidence",
  "suggested_fix_action",
  "suggested_fix_label",
];

const BedrockFindingSchema = z.object({
  event_id: z.string().nullable().optional(),
  character_id: z.string().nullable().optional(),
  severity: z.enum(["critical", "warning", "info"]).default("warning"),
  contradiction_type: z
    .enum(BEDROCK_CONTRADICTION_TYPES)
    .catch("timeline_anomaly"),
  title: z.string().min(3).max(160),
  explanation: z.string().min(10).max(800),
  evidence: z.string().max(400).default(""),
  suggested_fix_action: z
    .enum([
      "mark_flashback",
      "move_event_year",
      "remove_participant",
      "delete_event",
      "dismiss",
    ])
    .catch("dismiss"),
  suggested_fix_label: z.string().min(3).max(120).default("Review & resolve"),
  suggested_year: z.number().int().nullable().optional(),
});

const BedrockToolOutputSchema = z.object({
  findings: z.array(BedrockFindingSchema).default([]),
});

const CANON_LINTER_TOOL_CONFIG: ToolConfiguration = {
  tools: [
    {
      toolSpec: {
        name: "report_canon_contradictions",
        description:
          "Report all narrative, oath, relationship, faction, and causality continuity contradictions found in the worldbuilding database. If there are no contradictions beyond the SQL checks already listed, return an empty findings array.",
        inputSchema: {
          json: {
            type: "object",
            properties: {
              findings: {
                type: "array",
                description:
                  "List of narrative continuity contradictions found across the world's characters, factions, locations, relationships, and events.",
                items: {
                  type: "object",
                  properties: {
                    event_id: {
                      type: "string",
                      description:
                        "Exact UUID of the conflicting event from the context.",
                    },
                    character_id: {
                      type: "string",
                      description:
                        "Optional exact UUID of the primary character involved in the contradiction.",
                    },
                    severity: {
                      type: "string",
                      enum: ["critical", "warning", "info"],
                    },
                    contradiction_type: {
                      type: "string",
                      enum: [...BEDROCK_CONTRADICTION_TYPES],
                    },
                    title: {
                      type: "string",
                      description:
                        "Short headline describing the continuity error.",
                    },
                    explanation: {
                      type: "string",
                      description:
                        "Clear, specific explanation citing exact character names, faction rules, oaths, relationships, and years.",
                    },
                    evidence: {
                      type: "string",
                      description:
                        "Concise database citation (e.g., 'Event Year 370 (Bloodless Oath) vs Draft Event Year 405').",
                    },
                    suggested_fix_action: {
                      type: "string",
                      enum: [
                        "mark_flashback",
                        "move_event_year",
                        "remove_participant",
                        "delete_event",
                        "dismiss",
                      ],
                    },
                    suggested_fix_label: {
                      type: "string",
                      description:
                        "Short action button label (e.g., 'Remove Elder Mira from artillery role' or 'Mark event as Flashback').",
                    },
                    suggested_year: {
                      type: "integer",
                      description:
                        "Only required when suggested_fix_action is move_event_year.",
                    },
                  },
                  required: BEDROCK_REQUIRED_FIELDS,
                },
              },
            },
            required: ["findings"],
          },
        },
      },
    },
  ],
  toolChoice: {
    tool: {
      name: "report_canon_contradictions",
    },
  },
};

function buildWorldContextPrompt(
  bundle: WorldBundle,
  sqlFindings: SqlCanonRow[]
): string {
  const factionById = new Map(bundle.factions.map((f) => [f.id, f.name]));
  const locationById = new Map(bundle.locations.map((l) => [l.id, l]));
  const charById = new Map(bundle.characters.map((c) => [c.id, c]));

  const payload = {
    world: {
      name: bundle.world.name,
      era_label: bundle.world.era_label,
      summary: bundle.world.summary,
    },
    factions: bundle.factions.map((f) => ({
      id: f.id,
      name: f.name,
      alignment: f.alignment,
      motto: f.motto,
      founded_year: f.founded_year,
      dissolved_year: f.dissolved_year,
      description: f.description,
    })),
    locations: bundle.locations.map((l) => ({
      id: l.id,
      name: l.name,
      status: l.status,
      founded_year: l.founded_year ?? null,
      destroyed_year: l.destroyed_year,
      controlling_faction: l.controlling_faction_id
        ? factionById.get(l.controlling_faction_id) ?? null
        : null,
      description: l.description,
    })),
    characters: bundle.characters.map((c) => ({
      id: c.id,
      name: c.name,
      title: c.title,
      faction: c.faction_id ? factionById.get(c.faction_id) ?? null : null,
      status: c.status,
      birth_year: c.birth_year,
      death_year: c.death_year,
      traits: c.traits,
      bio: c.bio,
    })),
    relationships: bundle.relationships.map((r) => ({
      source: charById.get(r.source_character_id)?.name ?? r.source_character_id,
      target: charById.get(r.target_character_id)?.name ?? r.target_character_id,
      relation_type: r.relation_type,
      notes: r.notes,
    })),
    events: bundle.events.map((e) => {
      const loc = e.location_id ? locationById.get(e.location_id) : null;
      const participants = bundle.participants
        .filter((p) => p.event_id === e.id)
        .map((p) => ({
          character_id: p.character_id,
          character_name: charById.get(p.character_id)?.name ?? p.character_id,
          role: p.role,
        }));
      return {
        id: e.id,
        title: e.title,
        year: e.year,
        category: e.category,
        is_published: e.is_published,
        is_flashback: e.is_flashback,
        location: loc ? `${loc.name} (${loc.status})` : null,
        summary: e.summary,
        participants,
      };
    }),
    already_detected_by_sql: sqlFindings.map((s) => ({
      event_id: s.event_id,
      character_id: s.character_id,
      contradiction_type: s.contradiction_type,
      title: s.title,
    })),
  };

  return [
    "You are LoreKeeper's Continuity Editor.",
    "Analyze the relational worldbuilding dataset below and identify ONLY genuine, clear narrative/logical contradictions (especially involving unpublished draft events or events that violate established oaths, pacifist vows, deep rivalries, destroyed/ruined locations, or character/faction lore).",
    "Rules:",
    "1. Do NOT repeat hard death-year, pre-birth, unbuilt-location, or destroyed-location math errors already listed in `already_detected_by_sql`.",
    "2. Do NOT invent minor nitpicks when all events are consistent. If the established canon has no contradictions, return an empty `findings` array.",
    "3. Use exact `event_id` and `character_id` UUIDs from the dataset.",
    "4. Always invoke the `report_canon_contradictions` tool.",
    "",
    "WORLD DATASET (JSON):",
    JSON.stringify(payload, null, 2),
  ].join("\n");
}

export function getBedrockConfig() {
  const region =
    process.env.BEDROCK_REGION || process.env.AWS_REGION || "us-east-1";
  const modelId =
    process.env.BEDROCK_MODEL_ID ||
    process.env.AI_MODEL_ID ||
    DEFAULT_BEDROCK_MODEL_ID;
  return { region, modelId };
}

async function runBedrockConverseLinter(
  bundle: WorldBundle,
  sqlFindings: SqlCanonRow[]
): Promise<{
  findings: Array<z.infer<typeof BedrockFindingSchema>>;
  status: "ok" | "skipped_unconfigured" | "fallback_error";
  message?: string;
  modelId: string;
  region: string;
  zodValidated: boolean;
  latencyMs: number;
}> {
  const { region, modelId } = getBedrockConfig();
  const startedAt = Date.now();

  try {
    const client = new BedrockRuntimeClient({
      region,
      credentials: fromNodeProviderChain(),
    });

    const prompt = buildWorldContextPrompt(bundle, sqlFindings);

    const command = new ConverseCommand({
      modelId,
      system: [
        {
          text: "You are an exacting fiction continuity editor. You always respond by calling the report_canon_contradictions tool with strictly valid arguments.",
        },
      ],
      messages: [
        {
          role: "user",
          content: [{ text: prompt }],
        },
      ],
      inferenceConfig: {
        temperature: 0.1,
        maxTokens: 1500,
      },
      toolConfig: CANON_LINTER_TOOL_CONFIG,
    });

    const response = await client.send(command);
    const latencyMs = Date.now() - startedAt;
    const blocks = response.output?.message?.content ?? [];
    const toolUseBlock = blocks.find(
      (b) => b.toolUse?.name === "report_canon_contradictions"
    );

    if (!toolUseBlock?.toolUse?.input) {
      return {
        findings: [],
        status: "ok",
        modelId,
        region,
        zodValidated: true,
        latencyMs,
      };
    }

    const parsed = BedrockToolOutputSchema.safeParse(toolUseBlock.toolUse.input);
    if (!parsed.success) {
      return {
        findings: [],
        status: "fallback_error",
        message: `Bedrock tool schema mismatch: ${parsed.error.message}`,
        modelId,
        region,
        zodValidated: false,
        latencyMs,
      };
    }

    const validEventIds = new Set(bundle.events.map((e) => e.id));
    const validCharIds = new Set(bundle.characters.map((c) => c.id));

    const sanitized = parsed.data.findings.map((f) => ({
      ...f,
      event_id: f.event_id && validEventIds.has(f.event_id) ? f.event_id : null,
      character_id:
        f.character_id && validCharIds.has(f.character_id)
          ? f.character_id
          : null,
    }));

    return {
      findings: sanitized,
      status: "ok",
      modelId,
      region,
      zodValidated: true,
      latencyMs,
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const msg = err instanceof Error ? err.message : String(err);
    const isUnconfigured =
      msg.includes("Could not load credentials") ||
      msg.includes("NoCredentials") ||
      msg.includes("Unable to locate credentials");

    return {
      findings: [],
      status: isUnconfigured ? "skipped_unconfigured" : "fallback_error",
      message: msg,
      modelId,
      region,
      zodValidated: false,
      latencyMs,
    };
  }
}

function isMissingColumnOrRpcSignatureError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("demo_session_id") ||
    lower.includes("p_demo_session_id") ||
    lower.includes("does not exist") ||
    lower.includes("could not find the function")
  );
}

export async function runHybridCanonLinter(params: {
  client: AnyBackendClient;
  bundle: WorldBundle;
  ownerId: string;
  demoSessionId?: string | null;
}): Promise<CanonLinterRunResult> {
  const startedAt = Date.now();
  const { client, bundle, ownerId, demoSessionId = null } = params;
  const worldId = bundle.world.id;

  // 1. Layer 1: Deterministic PostgreSQL 17 RPC check ($0, SQL-first)
  const sqlStart = Date.now();
  let rpcRes = await client.rpc(
    "check_deterministic_canon",
    demoSessionId
      ? { p_world_id: worldId, p_demo_session_id: demoSessionId }
      : { p_world_id: worldId }
  );

  // Graceful fallback if the 2-arg migration hasn't been applied to the DB yet
  if (
    rpcRes.error &&
    demoSessionId &&
    isMissingColumnOrRpcSignatureError(rpcRes.error.message ?? "")
  ) {
    rpcRes = await client.rpc("check_deterministic_canon", {
      p_world_id: worldId,
    });
  }
  const sqlLatencyMs = Date.now() - sqlStart;

  if (rpcRes.error) {
    throw new Error(`PostgreSQL canon RPC failed: ${rpcRes.error.message}`);
  }

  const visibleEventIds = new Set(bundle.events.map((e) => e.id));
  const sqlRows = ((rpcRes.data ?? []) as SqlCanonRow[]).filter(
    (row) => !row.event_id || visibleEventIds.has(row.event_id)
  );

  // 2. Layer 2: Amazon Bedrock Converse API with strict Tool Calling
  // Sequential by design: $0 SQL runs first and passes already_detected_by_sql to Nova
  // so we never waste tokens duplicating deterministic timeline math.
  const bedrockRes = await runBedrockConverseLinter(bundle, sqlRows);

  // 3. Clear previous open checks (scoped to demoSessionId when in /demo)
  let deleteQuery = client
    .from("canon_checks")
    .delete()
    .eq("world_id", worldId)
    .eq("status", "open");
  if (demoSessionId) {
    deleteQuery = deleteQuery.eq("demo_session_id", demoSessionId);
  }
  let { error: deleteErr } = await deleteQuery;
  if (
    deleteErr &&
    demoSessionId &&
    isMissingColumnOrRpcSignatureError(deleteErr.message ?? "")
  ) {
    const fallbackDel = await client
      .from("canon_checks")
      .delete()
      .eq("world_id", worldId)
      .eq("status", "open");
    deleteErr = fallbackDel.error;
  }

  if (deleteErr) {
    throw new Error(`Failed clearing prior canon checks: ${deleteErr.message}`);
  }

  const buildRows = (includeSession: boolean) => [
    ...sqlRows.map((row) => ({
      world_id: worldId,
      owner_id: ownerId,
      event_id: row.event_id,
      character_id: row.character_id,
      source: "sql_deterministic" as const,
      severity: row.severity,
      contradiction_type: row.contradiction_type,
      title: row.title,
      explanation: row.explanation,
      evidence: row.evidence,
      suggested_fix_action: row.suggested_fix_action,
      suggested_fix_label: row.suggested_fix_label,
      suggested_fix_payload: row.suggested_fix_payload ?? {},
      status: "open" as const,
      model_id: "postgresql-17-rpc",
      ...(includeSession && demoSessionId
        ? { demo_session_id: demoSessionId }
        : {}),
    })),
    ...bedrockRes.findings.map((finding) => {
      const payload: SuggestedFixPayload = {
        event_id: finding.event_id ?? undefined,
      };
      if (
        finding.suggested_fix_action === "move_event_year" &&
        finding.suggested_year
      ) {
        payload.new_year = finding.suggested_year;
      }
      if (finding.suggested_fix_action === "mark_flashback") {
        payload.is_flashback = true;
      }
      if (
        finding.suggested_fix_action === "remove_participant" &&
        finding.character_id
      ) {
        payload.remove_character_id = finding.character_id;
      }

      return {
        world_id: worldId,
        owner_id: ownerId,
        event_id: finding.event_id ?? null,
        character_id: finding.character_id ?? null,
        source: "bedrock_llm" as const,
        severity: finding.severity,
        contradiction_type: finding.contradiction_type,
        title: finding.title,
        explanation: finding.explanation,
        evidence: finding.evidence,
        suggested_fix_action: finding.suggested_fix_action,
        suggested_fix_label: finding.suggested_fix_label,
        suggested_fix_payload: payload,
        status: "open" as const,
        model_id: bedrockRes.modelId,
        ...(includeSession && demoSessionId
          ? { demo_session_id: demoSessionId }
          : {}),
      };
    }),
  ];

  let inserted: CanonCheck[] = [];
  const rowsToInsert = buildRows(Boolean(demoSessionId));
  if (rowsToInsert.length > 0) {
    let insertRes = await client
      .from("canon_checks")
      .insert(rowsToInsert)
      .select();

    if (
      insertRes.error &&
      demoSessionId &&
      isMissingColumnOrRpcSignatureError(insertRes.error.message ?? "")
    ) {
      insertRes = await client
        .from("canon_checks")
        .insert(buildRows(false))
        .select();
    }

    if (insertRes.error) {
      throw new Error(
        `Failed saving canon checks: ${insertRes.error.message}`
      );
    }
    inserted = (insertRes.data ?? []) as CanonCheck[];
  }

  const bedrockToolContract: BedrockToolContract = {
    toolName: "report_canon_contradictions",
    requiredFields: BEDROCK_REQUIRED_FIELDS,
    contradictionTypes: [...BEDROCK_CONTRADICTION_TYPES],
    zodValidated: bedrockRes.zodValidated,
    region: bedrockRes.region,
    modelId: bedrockRes.modelId,
  };

  const sqlFindingsRaw: SqlFindingSummary[] = sqlRows.map((row) => ({
    event_id: row.event_id,
    character_id: row.character_id,
    contradiction_type: row.contradiction_type,
    severity: row.severity,
    title: row.title,
    evidence: row.evidence,
    suggested_fix_action: row.suggested_fix_action,
  }));

  return {
    worldId,
    findings: inserted,
    sqlCount: sqlRows.length,
    bedrockCount: bedrockRes.findings.length,
    bedrockStatus: bedrockRes.status,
    bedrockMessage: bedrockRes.message,
    modelUsed: bedrockRes.modelId,
    sqlLatencyMs,
    bedrockLatencyMs: bedrockRes.latencyMs,
    durationMs: Date.now() - startedAt,
    bedrockToolContract,
    sqlFindingsRaw,
  };
}
