import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import type { createServiceServerClient } from "./amplify-server";

type AnyBackendClient = ReturnType<typeof createServiceServerClient>;
import {
  BEDROCK_CONTRADICTION_TYPES,
  BEDROCK_SKIPPED_MESSAGE,
  deduplicateFindings,
  BEDROCK_REQUIRED_FIELDS,
  BEDROCK_TOOL_CONFIG,
  DEFAULT_BEDROCK_MODEL_ID,
  getBedrockCircuitState,
  getCanonRuleId,
  isBedrockAuthOrPolicyError,
  isBedrockEnabledByEnv,
  tripBedrockCircuit,
  validateBedrockToolOutput,
  type BedrockFinding,
} from "./canon-schema";
import type {
  BedrockRunStatus,
  BedrockToolContract,
  CanonCheck,
  CanonCheckSeverity,
  CanonLinterRunResult,
  SqlFindingSummary,
  SuggestedFixPayload,
  WorldBundle,
} from "./types";

export {
  BEDROCK_CONTRADICTION_TYPES,
  BEDROCK_REQUIRED_FIELDS,
  BEDROCK_TOOL_CONFIG,
  DEFAULT_BEDROCK_MODEL_ID,
  getBedrockCircuitState,
  getCanonRuleId,
  isBedrockEnabledByEnv,
  tripBedrockCircuit,
  validateBedrockToolOutput,
};

interface SqlCanonRow {
  event_id: string | null;
  event_title: string | null;
  event_year: number | null;
  character_id: string | null;
  character_name: string | null;
  contradiction_type: string;
  severity: CanonCheckSeverity;
  title: string;
  explanation: string;
  evidence: string;
  suggested_fix_action: string;
  suggested_fix_label: string;
  suggested_fix_payload: SuggestedFixPayload;
}

function buildWorldContextPrompt(
  bundle: WorldBundle,
  sqlFindings: SqlCanonRow[]
): string {
  const locationById = new Map(bundle.locations.map((l) => [l.id, l]));
  const factionById = new Map(bundle.factions.map((f) => [f.id, f]));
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
      description: l.description,
    })),
    characters: bundle.characters.map((c) => ({
      id: c.id,
      name: c.name,
      title: c.title,
      faction: c.faction_id ? factionById.get(c.faction_id)?.name ?? null : null,
      status: c.status,
      birth_year: c.birth_year,
      death_year: c.death_year,
      vow_forbids: c.vow_forbids ?? null,
      vow_description: c.vow_description ?? null,
      traits: c.traits,
      bio: c.bio,
    })),
    relationships: bundle.relationships.map((r) => ({
      source: charById.get(r.source_character_id)?.name ?? r.source_character_id,
      target: charById.get(r.target_character_id)?.name ?? r.target_character_id,
      type: r.relation_type,
      notes: r.notes,
    })),
    events: bundle.events.map((e) => {
      const eventParts = bundle.participants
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
        event_tags: e.event_tags ?? [],
        location: e.location_id
          ? locationById.get(e.location_id)?.name ?? null
          : null,
        is_flashback: e.is_flashback,
        is_published: e.is_published,
        summary: e.summary,
        participants: eventParts,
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
    "Analyze the relational worldbuilding dataset below and identify ONLY genuine, clear narrative/logical contradictions (especially involving unpublished draft events or events that violate established oaths, deep rivalries, destroyed/ruined locations, or character/faction lore).",
    "Rules:",
    "1. Do NOT repeat hard death-year, pre-birth, unbuilt-location, destroyed-location, or sworn-vow tag errors already listed in `already_detected_by_sql`.",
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
    process.env.BEDROCK_REGION || process.env.AWS_REGION || "ap-southeast-2";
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
  findings: BedrockFinding[];
  status: BedrockRunStatus;
  message?: string;
  modelId: string;
  region: string;
  zodValidated: boolean;
  latencyMs: number;
}> {
  const { region, modelId } = getBedrockConfig();

  if (!isBedrockEnabledByEnv()) {
    return {
      findings: [],
      status: "skipped_unconfigured",
      message:
        "Amazon Nova deep prose review is disabled via BEDROCK_ENABLED=false; deterministic PostgreSQL 17 checks completed.",
      modelId,
      region,
      zodValidated: false,
      latencyMs: 0,
    };
  }

  const circuit = getBedrockCircuitState();
  if (circuit.open) {
    return {
      findings: [],
      status: "circuit_open",
      message:
        circuit.reason ??
        `Amazon Nova invocation temporarily paused (${circuit.retryAfterSeconds}s cooldown) after AWS account authorization restriction.`,
      modelId,
      region,
      zodValidated: false,
      latencyMs: 0,
    };
  }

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
          text: "You are LoreKeeper, a strict fictional continuity editor. Always report findings via the report_canon_contradictions tool.",
        },
      ],
      messages: [
        {
          role: "user",
          content: [{ text: prompt }],
        },
      ],
      toolConfig: BEDROCK_TOOL_CONFIG,
      inferenceConfig: {
        maxTokens: 1400,
        temperature: 0.1,
      },
    });

    const response = await client.send(command);
    const contentBlocks = response.output?.message?.content ?? [];

    const toolUseBlock = contentBlocks.find(
      (block) => block.toolUse?.name === "report_canon_contradictions"
    );

    if (!toolUseBlock?.toolUse?.input) {
      return {
        findings: [],
        status: "ok",
        message: "Bedrock completed with zero narrative contradictions.",
        modelId,
        region,
        zodValidated: true,
        latencyMs: Date.now() - startedAt,
      };
    }

    const parsed = validateBedrockToolOutput(toolUseBlock.toolUse.input);
    if (!parsed.success) {
      return {
        findings: [],
        status: "fallback_error",
        message: `Bedrock tool output failed Zod validation: ${parsed.error.message}`,
        modelId,
        region,
        zodValidated: false,
        latencyMs: Date.now() - startedAt,
      };
    }

    return {
      findings: parsed.data.findings,
      status: "ok",
      modelId,
      region,
      zodValidated: true,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isUnconfigured =
      msg.includes("Could not load credentials") ||
      msg.includes("Missing credentials") ||
      msg.includes("UnrecognizedClientException");

    if (isBedrockAuthOrPolicyError(msg)) {
      tripBedrockCircuit(
        BEDROCK_SKIPPED_MESSAGE
      );
    }

    return {
      findings: [],
      status: isUnconfigured ? "skipped_unconfigured" : "fallback_error",
      message: msg,
      modelId,
      region,
      zodValidated: false,
      latencyMs: Date.now() - startedAt,
    };
  }
}

function isValidUuid(v: string | null | undefined): v is string {
  if (!v) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    v
  );
}

function isMissingColumnOrRpcSignatureError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("demo_session_id") ||
    lower.includes("p_demo_session_id") ||
    lower.includes("could not find the function") ||
    (lower.includes("column") && lower.includes("does not exist"))
  );
}

function findingKey(
  eventId: string | null | undefined,
  characterId: string | null | undefined,
  contradictionType: string
): string {
  return `${eventId ?? "none"}::${characterId ?? "none"}::${contradictionType}`;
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

  // 1. Layer 1: Deterministic PostgreSQL 17 RPC ($0 LLM tokens, SECURITY INVOKER)
  const sqlStartedAt = Date.now();
  let rpcRes = await client.rpc("check_deterministic_canon", {
    p_world_id: worldId,
    ...(demoSessionId ? { p_demo_session_id: demoSessionId } : {}),
  });

  if (
    rpcRes.error &&
    demoSessionId &&
    isMissingColumnOrRpcSignatureError(rpcRes.error.message ?? "")
  ) {
    rpcRes = await client.rpc("check_deterministic_canon", {
      p_world_id: worldId,
    });
  }

  const sqlLatencyMs = Date.now() - sqlStartedAt;

  if (rpcRes.error) {
    throw new Error(`Deterministic SQL linter failed: ${rpcRes.error.message}`);
  }

  const validEventIds = new Set(bundle.events.map((e) => e.id));
  const validCharIds = new Set(bundle.characters.map((c) => c.id));

  // Filter to this session's events so pre-migration fallbacks still stay scoped
  const allSqlRows = ((rpcRes.data ?? []) as SqlCanonRow[]).filter(
    (row) => !row.event_id || validEventIds.has(row.event_id)
  );

  // Preserve intentional author exceptions so re-running Check Canon honors creative intent
  const exceptionKeys = new Set(
    bundle.canonChecks
      .filter(
        (c) =>
          c.status === "exception" ||
          (c.status === "dismissed" && Boolean(c.suggested_fix_payload?.exception_reason))
      )
      .map((c) => findingKey(c.event_id, c.character_id, c.contradiction_type))
  );

  const sqlRows = deduplicateFindings(
    allSqlRows.filter(
      (row) =>
        !exceptionKeys.has(
          findingKey(row.event_id, row.character_id, row.contradiction_type)
        )
    )
  );

  // 2. Layer 2: Optional Amazon Bedrock Converse deep prose pass (circuit-breaker protected)
  const bedrockRes = await runBedrockConverseLinter(bundle, sqlRows);

  const filteredBedrockFindings = deduplicateFindings(
    bedrockRes.findings.filter((f) => {
      const evId =
        isValidUuid(f.event_id) && validEventIds.has(f.event_id)
          ? f.event_id
          : null;
      const chId =
        isValidUuid(f.character_id) && validCharIds.has(f.character_id)
          ? f.character_id
          : null;
      return !exceptionKeys.has(findingKey(evId, chId, f.contradiction_type));
    })
  );

  // 3. Clear previous open findings scoped to this world (+ visitor session) while keeping exceptions/resolved
  let deleteQuery = client
    .from("canon_checks")
    .delete()
    .eq("world_id", worldId)
    .eq("status", "open");

  if (demoSessionId) {
    deleteQuery = deleteQuery.eq("demo_session_id", demoSessionId);
  }

  const deleteRes = await deleteQuery;
  if (
    deleteRes.error &&
    demoSessionId &&
    isMissingColumnOrRpcSignatureError(deleteRes.error.message ?? "")
  ) {
    await client
      .from("canon_checks")
      .delete()
      .eq("world_id", worldId)
      .eq("status", "open");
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
      model_id: "postgresql-17",
      ...(includeSession && demoSessionId
        ? { demo_session_id: demoSessionId }
        : {}),
    })),
    ...filteredBedrockFindings.map((f) => {
      const eventId =
        isValidUuid(f.event_id) && validEventIds.has(f.event_id)
          ? f.event_id
          : null;
      const characterId =
        isValidUuid(f.character_id) && validCharIds.has(f.character_id)
          ? f.character_id
          : null;

      const payload: SuggestedFixPayload = {};
      if (eventId) payload.event_id = eventId;
      if (typeof f.suggested_new_year === "number") {
        payload.new_year = f.suggested_new_year;
      }
      if (f.suggested_fix_action === "remove_participant" && characterId) {
        payload.remove_character_id = characterId;
      }

      return {
        world_id: worldId,
        owner_id: ownerId,
        event_id: eventId,
        character_id: characterId,
        source: "bedrock_llm" as const,
        severity: f.severity,
        contradiction_type: f.contradiction_type,
        title: f.title,
        explanation: f.explanation,
        evidence: f.evidence,
        suggested_fix_action: f.suggested_fix_action,
        suggested_fix_label: f.suggested_fix_label,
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
    ruleId: getCanonRuleId(row.contradiction_type, "sql_deterministic"),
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
    bedrockCount: filteredBedrockFindings.length,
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
