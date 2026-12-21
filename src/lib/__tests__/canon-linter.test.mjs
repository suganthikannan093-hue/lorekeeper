import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";
import {
  BEDROCK_TOOL_CONFIG,
  DEFAULT_BEDROCK_MODEL_ID,
  getBedrockCircuitState,
  deduplicateFindings,
  getCanonRuleId,
  isBedrockAuthOrPolicyError,
  resetBedrockCircuit,
  tripBedrockCircuit,
  validateBedrockToolOutput,
} from "../canon-schema.ts";

// Clearly labeled mock fixtures for unit-testing the Amazon Nova Converse
// report_canon_contradictions Zod contract (never disguised as live inference).
const MOCK_VALID_NOVA_TOOL_PAYLOAD = {
  findings: [
    {
      event_id: "60000000-0000-4000-8000-000000000099",
      character_id: "40000000-0000-4000-8000-000000000006",
      severity: "warning",
      contradiction_type: "relationship_conflict",
      title: "Captain Sera Dain warmly celebrates General Thorne",
      explanation:
        "Captain Sera Dain holds a recorded blood feud against General Kaelen Thorne after the Siege of Khazara (Year 402), yet the draft gala depicts her warmly celebrating his triumph.",
      evidence:
        "character_relationships(Sera Dain -> Kaelen Thorne: Blood Feud) vs Draft Event Year 406",
      suggested_fix_action: "remove_participant",
      suggested_fix_label: "Remove Captain Sera Dain from banquet guest list",
    },
  ],
};

describe("LoreKeeper Bedrock Converse tool contract & Zod validator", () => {
  it("pins the default model to global.amazon.nova-2-lite-v1:0", () => {
    assert.equal(DEFAULT_BEDROCK_MODEL_ID, "global.amazon.nova-2-lite-v1:0");
  });

  it("exposes report_canon_contradictions in BEDROCK_TOOL_CONFIG", () => {
    const toolSpec = BEDROCK_TOOL_CONFIG.tools?.[0]?.toolSpec;
    assert.equal(toolSpec?.name, "report_canon_contradictions");
  });

  it("accepts a valid mock report_canon_contradictions tool payload", () => {
    const parsed = validateBedrockToolOutput(MOCK_VALID_NOVA_TOOL_PAYLOAD);
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.findings.length, 1);
      assert.equal(parsed.data.findings[0].contradiction_type, "relationship_conflict");
      assert.equal(parsed.data.findings[0].suggested_fix_action, "remove_participant");
    }
  });

  it("accepts an empty findings array when canon is consistent", () => {
    const parsed = validateBedrockToolOutput({ findings: [] });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.findings.length, 0);
    }
  });

  it("rejects malformed tool output with invalid contradiction_type or short title", () => {
    const parsed = validateBedrockToolOutput({
      findings: [
        {
          severity: "critical",
          contradiction_type: "made_up_type",
          title: "No",
          explanation: "Too short",
          evidence: "x",
          suggested_fix_action: "dismiss",
          suggested_fix_label: "Dismiss",
        },
      ],
    });
    assert.equal(parsed.success, false);
  });
});

describe("Deterministic PostgreSQL 17 rule IDs (CANON-001..005)", () => {
  it("maps all 5 deterministic SQL checks to explicit compiler rule IDs", () => {
    assert.equal(getCanonRuleId("posthumous_participation", "sql_deterministic"), "CANON-001");
    assert.equal(getCanonRuleId("pre_birth_participation", "sql_deterministic"), "CANON-002");
    assert.equal(getCanonRuleId("destroyed_location_conflict", "sql_deterministic"), "CANON-003");
    assert.equal(getCanonRuleId("unbuilt_location_conflict", "sql_deterministic"), "CANON-004");
    assert.equal(getCanonRuleId("sworn_vow_conflict", "sql_deterministic"), "CANON-005");
    assert.equal(getCanonRuleId("custom_canon_rule", "sql_deterministic"), "CANON-CUSTOM");
    assert.equal(getCanonRuleId("oath_violation", "bedrock_llm"), "NOVA-SEMANTIC");
  });
});

describe("Bedrock availability circuit breaker", () => {
  beforeEach(() => {
    resetBedrockCircuit();
  });

  it("detects AWS account NOT_AUTHORIZED and ValidationException policy errors", () => {
    assert.equal(
      isBedrockAuthOrPolicyError("ValidationException: Operation not allowed"),
      true
    );
    assert.equal(
      isBedrockAuthOrPolicyError("authorizationStatus: NOT_AUTHORIZED"),
      true
    );
    assert.equal(isBedrockAuthOrPolicyError("Transient network timeout"), false);
  });

  it("opens on tripBedrockCircuit and resets cleanly", () => {
    assert.equal(getBedrockCircuitState().open, false);
    tripBedrockCircuit("Account Bedrock restricted");
    const openState = getBedrockCircuitState();
    assert.equal(openState.open, true);
    assert.equal(openState.reason, "Account Bedrock restricted");
    assert.ok(openState.retryAfterSeconds > 0);
    resetBedrockCircuit();
    assert.equal(getBedrockCircuitState().open, false);
  });
});

describe("Finding deduplication", () => {
  it("deduplicates identical (event_id, character_id, contradiction_type, title) findings while keeping distinct ones", () => {
    const deduped = deduplicateFindings([
      {
        event_id: "ev-1",
        character_id: "ch-1",
        contradiction_type: "posthumous_participation",
        title: "Lord Varyn Solis appears after recorded death",
      },
      {
        event_id: "ev-1",
        character_id: "ch-1",
        contradiction_type: "posthumous_participation",
        title: "Lord Varyn Solis appears after recorded death",
      },
      {
        event_id: "ev-1",
        character_id: "ch-2",
        contradiction_type: "sworn_vow_conflict",
        title: "Elder Mira violates sworn vow (artillery)",
      },
    ]);
    assert.equal(deduped.length, 2);
  });
});
