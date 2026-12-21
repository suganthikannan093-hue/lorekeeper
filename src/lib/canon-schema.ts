import type { ToolConfiguration } from "@aws-sdk/client-bedrock-runtime";
import { z } from "zod";

export const DEFAULT_BEDROCK_MODEL_ID = "global.amazon.nova-2-lite-v1:0";

export const CANON_RULE_IDS: Record<string, string> = {
  posthumous_participation: "CANON-001",
  pre_birth_participation: "CANON-002",
  destroyed_location_conflict: "CANON-003",
  unbuilt_location_conflict: "CANON-004",
  sworn_vow_conflict: "CANON-005",
  custom_canon_rule: "CANON-CUSTOM",
};

export function getCanonRuleId(
  contradictionType: string,
  source: "sql_deterministic" | "bedrock_llm"
): string {
  if (source === "sql_deterministic") {
    return CANON_RULE_IDS[contradictionType] ?? "CANON-SQL";
  }
  return "NOVA-SEMANTIC";
}

export const EXCEPTION_REASON_LABELS: Record<string, string> = {
  ghost_resurrection: "Ghost / Resurrection",
  flashback_framing: "Flashback Framing",
  deliberate_oath_break: "Deliberate Oath Break",
  unreliable_narrator: "Unreliable Narrator",
};

export const BEDROCK_CONTRADICTION_TYPES = [
  "oath_violation",
  "allegiance_conflict",
  "relationship_conflict",
  "location_state_conflict",
  "chronology_logic",
  "character_voice_conflict",
] as const;

export const BEDROCK_REQUIRED_FIELDS = [
  "severity",
  "contradiction_type",
  "title",
  "explanation",
  "evidence",
  "suggested_fix_action",
  "suggested_fix_label",
];

export const BedrockFindingSchema = z.object({
  event_id: z.string().nullable().optional(),
  character_id: z.string().nullable().optional(),
  severity: z.enum(["critical", "warning", "info"]).default("warning"),
  contradiction_type: z
    .enum(BEDROCK_CONTRADICTION_TYPES)
    .default("chronology_logic"),
  title: z.string().min(4).max(160),
  explanation: z.string().min(10).max(900),
  evidence: z.string().min(4).max(400),
  suggested_fix_action: z
    .enum([
      "move_event_year",
      "mark_flashback",
      "remove_participant",
      "remove_event_tag",
      "delete_event",
      "dismiss",
    ])
    .default("dismiss"),
  suggested_fix_label: z.string().min(3).max(140).default("Review finding"),
  suggested_new_year: z.number().int().min(1).max(9999).nullable().optional(),
});

export const BedrockToolResponseSchema = z.object({
  findings: z.array(BedrockFindingSchema).max(6).default([]),
});

export type BedrockFinding = z.infer<typeof BedrockFindingSchema>;
export type BedrockToolResponse = z.infer<typeof BedrockToolResponseSchema>;

export function validateBedrockToolOutput(input: unknown) {
  return BedrockToolResponseSchema.safeParse(input);
}

export const BEDROCK_TOOL_CONFIG: ToolConfiguration = {
  tools: [
    {
      toolSpec: {
        name: "report_canon_contradictions",
        description:
          "Report narrative, oath, allegiance, relationship, or logical canon contradictions detected across the fictional world's events, characters, factions, and locations. Return an empty findings array if canon is consistent.",
        inputSchema: {
          json: {
            type: "object",
            properties: {
              findings: {
                type: "array",
                description:
                  "Distinct narrative contradictions NOT already covered by deterministic SQL lifespan/location/vow rules.",
                items: {
                  type: "object",
                  properties: {
                    event_id: {
                      type: "string",
                      description:
                        "Exact UUID of the conflicting event from the provided dataset.",
                    },
                    character_id: {
                      type: "string",
                      description:
                        "Exact UUID of the primary conflicting character, if applicable.",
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
                        "Concise headline (e.g., 'Elder Mira violates the Bloodless Oath').",
                    },
                    explanation: {
                      type: "string",
                      description:
                        "Clear 1–2 sentence explanation citing specific established facts and the conflicting draft event.",
                    },
                    evidence: {
                      type: "string",
                      description:
                        "Short structured evidence string naming the conflicting entities/years.",
                    },
                    suggested_fix_action: {
                      type: "string",
                      enum: [
                        "move_event_year",
                        "mark_flashback",
                        "remove_participant",
                        "remove_event_tag",
                        "delete_event",
                        "dismiss",
                      ],
                    },
                    suggested_fix_label: {
                      type: "string",
                      description:
                        "Button label for a 1-click author fix (e.g., 'Remove Elder Mira from draft event').",
                    },
                    suggested_new_year: {
                      type: "integer",
                      description:
                        "Only when suggested_fix_action is move_event_year.",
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

// Server-side Bedrock availability circuit breaker so doomed calls do not slow /demo clicks
const CIRCUIT_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes

let circuitOpenUntil = 0;
let circuitReason: string | null = null;

export function isBedrockEnabledByEnv(): boolean {
  const raw = process.env.BEDROCK_ENABLED;
  if (!raw) return true;
  const normalized = raw.trim().toLowerCase();
  return normalized !== "false" && normalized !== "0" && normalized !== "off";
}

export function isBedrockAuthOrPolicyError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("not_authorized") ||
    lower.includes("operation not allowed") ||
    lower.includes("accessdenied") ||
    lower.includes("access denied") ||
    lower.includes("unrecognizedclient") ||
    lower.includes("invalidclienttoken") ||
    lower.includes("missing credentials") ||
    lower.includes("could not load credentials")
  );
}

export function getBedrockCircuitState(now = Date.now()): {
  open: boolean;
  reason: string | null;
  retryAfterSeconds: number;
} {
  if (now < circuitOpenUntil) {
    return {
      open: true,
      reason: circuitReason,
      retryAfterSeconds: Math.max(1, Math.ceil((circuitOpenUntil - now) / 1000)),
    };
  }
  return { open: false, reason: null, retryAfterSeconds: 0 };
}

export function tripBedrockCircuit(reason: string, now = Date.now()): void {
  circuitOpenUntil = now + CIRCUIT_COOLDOWN_MS;
  circuitReason = reason;
}

export function resetBedrockCircuit(): void {
  circuitOpenUntil = 0;
  circuitReason = null;
}

export const BEDROCK_SKIPPED_MESSAGE =
  "Deep prose review skipped: Amazon Nova invocation is restricted on this AWS account. Deterministic PostgreSQL checks completed; no AI output was simulated.";

export interface DeduplicatableFinding {
  event_id?: string | null;
  character_id?: string | null;
  contradiction_type: string;
  title: string;
}

export function deduplicateFindings<T extends DeduplicatableFinding>(
  items: T[]
): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const key = [
      item.event_id ?? "none",
      item.character_id ?? "none",
      item.contradiction_type,
      item.title.trim().toLowerCase(),
    ].join("::");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}
