#!/usr/bin/env node
/**
 * Automated 2-cycle live smoke test for LoreKeeper /demo integrity.
 * Usage: node scripts/smoke-test-demo.mjs [baseUrl]
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";

const BASE_URL = (process.argv[2] || "https://lorekeeper-un9njv.amplify.app").replace(/\/$/, "");
const DEMO_WORLD_ID = "10000000-0000-4000-8000-000000000001";
const MIRA_ID = "40000000-0000-4000-8000-000000000004";
const ASHFIELD_ID = "30000000-0000-4000-8000-000000000003";

const sessionId = `smoke_${crypto.randomBytes(6).toString("hex")}`;
const headers = {
  "content-type": "application/json",
  "x-demo-session-id": sessionId,
};

async function api(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, ok: res.ok, json };
}

async function runCycle(cycle) {
  console.log(`\n=== Smoke Cycle ${cycle}/2 (session: ${sessionId}) ===`);

  // 1. Reset
  const reset1 = await api("/api/demo/reset", { method: "POST" });
  assert.equal(reset1.status, 200, `Reset #1 failed: ${JSON.stringify(reset1.json)}`);
  console.log("  ✓ reset #1 -> 200 OK");

  // 2. Inject Ashfield Paradox (twice to verify idempotency)
  const inj1 = await api("/api/demo/inject", {
    method: "POST",
    body: JSON.stringify({ scenario: "ashfield_paradox" }),
  });
  assert.ok(inj1.status === 200 || inj1.status === 201, `Inject #1 failed: ${JSON.stringify(inj1.json)}`);
  const inj2 = await api("/api/demo/inject", {
    method: "POST",
    body: JSON.stringify({ scenario: "ashfield_paradox" }),
  });
  assert.equal(inj2.status, 200, `Idempotent inject #2 failed: ${JSON.stringify(inj2.json)}`);
  assert.equal(inj2.json.alreadyInjected, true, "Second inject should report alreadyInjected=true");
  console.log("  ✓ inject (idempotent) -> OK");

  // 3. Check Canon: verify zero duplicates and CANON-001 + CANON-005 present
  const check1 = await api("/api/canon-check", {
    method: "POST",
    body: JSON.stringify({ worldId: DEMO_WORLD_ID }),
  });
  assert.equal(check1.status, 200, `Check #1 failed: ${JSON.stringify(check1.json)}`);
  const findings = check1.json.result?.findings ?? [];
  const types = findings.map((f) => f.contradiction_type);
  assert.ok(types.includes("posthumous_participation"), "Missing CANON-001 posthumous_participation");
  assert.ok(types.includes("sworn_vow_conflict"), "Missing CANON-005 sworn_vow_conflict");

  // Assert zero duplicate findings
  const seenKeys = new Set();
  for (const f of findings) {
    const key = `${f.event_id}::${f.character_id}::${f.contradiction_type}::${f.title}`;
    assert.ok(!seenKeys.has(key), `Duplicate finding detected: ${key}`);
    seenKeys.add(key);
  }
  console.log(`  ✓ check #1 -> ${findings.length} unique findings (CANON-001 & CANON-005 verified)`);

  // 4. Resolve Mira's vow conflict via 1-click fix + mark Varyn as Intentional Exception
  const vowFinding = findings.find((f) => f.contradiction_type === "sworn_vow_conflict");
  const postFinding = findings.find((f) => f.contradiction_type === "posthumous_participation");

  const fixRes = await api(`/api/canon-check/${vowFinding.id}/resolve`, {
    method: "POST",
    body: JSON.stringify({ action: "apply_suggested" }),
  });
  assert.equal(fixRes.status, 200, `1-click fix failed: ${JSON.stringify(fixRes.json)}`);

  const excRes = await api(`/api/canon-check/${postFinding.id}/resolve`, {
    method: "POST",
    body: JSON.stringify({
      action: "mark_exception",
      exceptionReason: "ghost_resurrection",
      exceptionNote: "Smoke test ghost exception",
    }),
  });
  assert.equal(excRes.status, 200, `Intentional exception failed: ${JSON.stringify(excRes.json)}`);
  console.log("  ✓ resolve (1-click fix + ghost exception) -> 200 OK");

  // 5. Create custom canon rule & verify CANON-CUSTOM triggers
  const ruleRes = await api("/api/demo/rules", {
    method: "POST",
    body: JSON.stringify({
      worldId: DEMO_WORLD_ID,
      name: "Elder Mira cannot enter Ashfield Basin",
      rule_type: "character_forbids_location",
      subject_character_id: MIRA_ID,
      target_location_id: ASHFIELD_ID,
    }),
  });
  assert.equal(ruleRes.status, 201, `Custom rule creation failed: ${JSON.stringify(ruleRes.json)}`);

  const check2 = await api("/api/canon-check", {
    method: "POST",
    body: JSON.stringify({ worldId: DEMO_WORLD_ID }),
  });
  assert.equal(check2.status, 200, `Check #2 failed: ${JSON.stringify(check2.json)}`);
  const customFindings = (check2.json.result?.findings ?? []).filter(
    (f) => f.contradiction_type === "custom_canon_rule"
  );
  assert.ok(customFindings.length >= 1, "Expected CANON-CUSTOM finding after adding custom rule");
  console.log(`  ✓ custom rule -> CANON-CUSTOM triggered (${customFindings.length} finding)`);

  // 6. Final reset for cycle
  const reset2 = await api("/api/demo/reset", { method: "POST" });
  assert.equal(reset2.status, 200, `Reset #2 failed: ${JSON.stringify(reset2.json)}`);
  console.log("  ✓ reset #2 -> 200 OK");
}

console.log(`Running 2-cycle LoreKeeper smoke test against ${BASE_URL}...`);
await runCycle(1);
await runCycle(2);
console.log("\nALL 2 SMOKE CYCLES PASSED!");
