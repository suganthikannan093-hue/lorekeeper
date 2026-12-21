# Building LoreKeeper: A Continuity Compiler & Spoiler-Safe Wiki on AWS Amplify Gen 3

*In Year 405, Lord Varyn Solis rallied the Sunspire vanguard across Ashfield Basin while Elder Mira Oakhaven personally directed Verdant Veil siege cannons to shell the Directorate camp. It read like a gripping chapter—until a beta reader pointed out two fatal errors: Lord Varyn died holding the bridge at Khazara in Year 402, and Elder Mira swore the Bloodless Oath in Year 370 forbidding artillery warfare.*

Every author of a long-running fiction series or web serial hits this wall around Chapter 15. Your world bible sprawls across markdown folders, spreadsheets, and sticky notes. Notes apps store text, not relational invariants—and generic AI writing assistants often make continuity worse by hallucinating over your voice.

**LoreKeeper** takes the opposite stance: it never writes a single word of prose for you. Built natively on **AWS Amplify Gen 3**, LoreKeeper is a **continuity compiler and spoiler-safe reader wiki** that catches impossible timelines, destroyed locations, and broken character vows in milliseconds inside PostgreSQL 17, lets authors record intentional rule-breaking (ghosts, flashbacks, deliberate oath breaks), and uses Row-Level Security so unpublished chapters never leak to fans.

- **Live Demo (No Login):** https://lorekeeper-un9njv.amplify.app/demo
- **Public SSR Wiki:** https://lorekeeper-un9njv.amplify.app/world/shattered-reach
- **Source Code:** https://github.com/suganthikannan093-hue/lorekeeper

---

## The Core Engineering Insight: Don't Pay an LLM to Do SQL's Job

When we started building LoreKeeper with the **AWS Agent Toolkit `aws-amplify` skill**, the tempting hackathon shortcut was to dump the entire world bible into a prompt and ask a foundation model to find plot holes. We rejected that design for three reasons:

1. **Determinism beats vibes on hard facts.** Whether Year 405 is greater than `death_year = 402` or whether `'artillery'` violates `vow_forbids = 'artillery'` is relational math, not a creative guessing game.
2. **Marginal inference cost should be $0 for provable rules.** Every edit an author makes while revising a chapter shouldn't burn LLM tokens.
3. **Resilience matters.** If an AWS account's Bedrock access is throttled or restricted, a SQL-first compiler still delivers its core value immediately without crashing.

With **AWS Amplify Gen 3** introducing managed Serverless PostgreSQL 17 and a PostgREST Data API, we pushed five deterministic compiler rules (`CANON-001` through `CANON-005`) directly into a `SECURITY INVOKER` PostgreSQL RPC: `public.check_deterministic_canon(p_world_id, p_demo_session_id)`.

Here is `CANON-005` ("Vows as Data") running directly inside PostgreSQL 17:

```sql
-- CANON-005: Sworn-vow conflict ("Vows as Data" in $0 SQL)
select
  e.id as event_id, c.id as character_id,
  'sworn_vow_conflict'::text as contradiction_type,
  (c.name || ' violates sworn vow (' || c.vow_forbids || ')')::text as title,
  'remove_event_tag'::text as suggested_fix_action
from public.events e
join public.event_participants ep on ep.event_id = e.id
join public.characters c on c.id = ep.character_id
where e.world_id = p_world_id
  and e.is_flashback = false
  and c.vow_forbids is not null
  and exists (
    select 1 from unnest(coalesce(e.event_tags, '{}'::text[])) as t(tag)
    where lower(trim(t.tag)) = lower(trim(c.vow_forbids))
  );
```

Alongside `CANON-005`, the same RPC checks:
- **`CANON-001` (Posthumous Participation):** character appears after `death_year` in a non-flashback scene.
- **`CANON-002` (Pre-Birth Participation):** character appears before `birth_year`.
- **`CANON-003` (Destroyed Location):** scene takes place after `locations.destroyed_year`.
- **`CANON-004` (Unbuilt Location):** scene takes place before `locations.founded_year`.

---

## Honoring Creative Intent: Intentional Narrative Exceptions

Fiction writers break rules on purpose. A dead commander might appear as a ghost; a pacifist might deliberately break her vow at a story's climax; a chapter might be told by an unreliable narrator. A naive linter that treats every twist as a hard bug gets turned off in five minutes.

In LoreKeeper, every compiler diagnostic displays the **Rule ID**, **Established Canon Record**, and **Conflicting Draft Record** side by side with two paths:
- **1-Click Relational Fix:** move the event year, mark it as a flashback, or remove the conflicting tag/participant.
- **Intentional Exception:** acknowledge the finding as *Ghost / Resurrection*, *Flashback Framing*, *Deliberate Oath Break*, or *Unreliable Narrator* with an author note. LoreKeeper stores the exception on `canon_checks` and preserves it across future **Check Canon** runs (`0 unresolved errors · 1 intentional exception`).

---

## Row-Level Security as a Spoiler Shield

In Amplify Gen 3, Managed Better Auth JWT claims map directly into PostgreSQL's `auth.uid()` through PostgREST. Every lore entity carries an `is_published` boolean enforced by Row-Level Security:
- Inside Creator Studio (and the isolated `/demo` sandbox), authors draft unpublished twists (`is_published = false`) and inspect them with the compiler.
- On the public SSR reader wiki (`/world/shattered-reach`), unauthenticated visitors query through the PostgreSQL `anon` role—where RLS guarantees unpublished spoilers never leave the database.

---

## Optional Layer 2: Amazon Nova Converse + Honest Resilience

For subtler freeform prose clashes that SQL cannot express (like two blood-feud rivals warmly toasting each other), LoreKeeper implements a second sequential pass using **Amazon Bedrock Converse** (`global.amazon.nova-2-lite-v1:0`) with forced tool calling (`report_canon_contradictions`) validated by **Zod** and verified in our unit test suite (`npm test`).

Because our hackathon AWS account currently has Bedrock model invocation restricted (`NOT_AUTHORIZED`), we built a server-side **Bedrock availability circuit breaker** (plus `BEDROCK_ENABLED=false` support) and transparent UI status lines so Layer 1 PostgreSQL 17 checks always complete in milliseconds without hanging on doomed network calls—and we never inject simulated AI output into the live UI.

---

## Running Cost Breakdown (Amplify Basic Tier)

We distinguish **zero marginal LLM inference cost** for Layer 1 from underlying AWS hosting and database infrastructure:

| Component | Tier / Pricing Model | Expected Monthly Cost (Hobby / Demo Traffic) |
| :--- | :--- | :--- |
| **AWS Amplify Gen 3 Hosting** | Free / Basic Tier (Next.js SSR + CDN) | **$0.00 – $1.00 / mo** (within free tier build/transfer allowances) |
| **Amplify Gen 3 Serverless PostgreSQL 17** | Serverless compute + storage | **$0.00 – $5.00 / mo** (scales to zero when idle on hobby workloads) |
| **Layer 1 Deterministic Canon Compiler** | In-database PostgreSQL 17 RPC (`CANON-001`..`CANON-005`) | **$0.00 marginal LLM token cost** |
| **Layer 2 Amazon Nova 2 Lite (Optional)** | Bedrock Converse on-demand tokens (when enabled) | **~$0.0005 per deep prose check** (~$0.50 / 1,000 checks) |

**Observed build-period AWS cost:** under $1 across development and live judging traffic, keeping LoreKeeper sustainable long after the hackathon ends.

Try the unscripted inline sandbox yourself—no login required—at https://lorekeeper-un9njv.amplify.app/demo, or inspect the full source and unit tests at https://github.com/suganthikannan093-hue/lorekeeper.
