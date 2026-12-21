# Building LoreKeeper: A Continuity Compiler & Spoiler-Safe Wiki on AWS Amplify Gen 3

> **Illustrative scenario:** *In Year 405, Lord Varyn Solis leads the artillery siege of Ashfield while Elder Mira directs the cannons.* It reads like an intense chapter—until you check your world bible and realize Lord Varyn died holding the bridge at Khazara in Year 402, and Elder Mira swore the Bloodless Oath in Year 370 forbidding artillery warfare.

Every serialized-fiction author and long-running tabletop GM hits this wall. Existing worldbuilding tools—World Anvil, Campfire, Notion, spreadsheets—are passive storage. They remember your lore, but they never tell you when Chapter 14 breaks Chapter 3. And asking a generative AI chatbot to "keep track of my world" only introduces hallucinations and dilutes the author's voice.

**Other tools remember your world; LoreKeeper checks whether it still makes sense.** Built on **AWS Amplify Gen 3** (PostgreSQL 17, PostgREST, Managed Better Auth, Row-Level Security, and Next.js 16 SSR), LoreKeeper is a **continuity compiler and spoiler-safe reader wiki** that never writes a word of prose for you.

- **Live Demo (No Login):** https://lorekeeper-un9njv.amplify.app/demo
- **Live Public Wiki (SSR + RLS):** https://lorekeeper-un9njv.amplify.app/world/shattered-reach
- **Source Code:** https://github.com/suganthikannan093-hue/lorekeeper

---

## The Core Engineering Insight: Don't Pay an LLM to Do SQL's Job

Most hackathon projects throw an entire story into an LLM prompt and hope for the best. That's slow, expensive, and non-deterministic. Timeline arithmetic, location lifecycles, and structured character vows are **relational invariants**—PostgreSQL 17 enforces them in ~35 milliseconds for **$0.00 in LLM tokens**.

LoreKeeper models Worlds, Factions, Locations, Characters, Events, Participants, Relationships, and Author-Defined Rules (`public.canon_rules`) in PostgreSQL 17 and compiles them inside a single `SECURITY INVOKER` RPC (`public.check_deterministic_canon`):

- **`CANON-001` / `CANON-002`:** Posthumous and pre-birth character appearances.
- **`CANON-003` / `CANON-004`:** Events set in destroyed or unbuilt locations.
- **`CANON-005` ("Vows as Data"):** Structured character vows (`characters.vow_forbids`) checked against event tags (`events.event_tags`) in pure SQL:

```sql
-- CANON-005: Catch sworn-vow violations in $0 PostgreSQL 17 SQL
select e.id as event_id, c.id as character_id,
       'sworn_vow_conflict'::text as contradiction_type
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

- **`CANON-CUSTOM` (Author-Defined Rules):** Five hardcoded rules make a clever demo; configurable rules make a compiler. Authors can define relational rules in `public.canon_rules`—such as *"Elder Mira cannot enter Ashfield Basin"*—and PostgreSQL 17 immediately compiles them alongside the 5 built-in checks.

![LoreKeeper PostgreSQL 17 Continuity Diagnostics — CANON-001 & CANON-005](screenshots/demo-prose-diagnostics.png)
*Live capture from `/demo`: PostgreSQL 17 flags `CANON-001` (posthumous commander) and `CANON-005` (broken Bloodless Oath) side-by-side with 1-click fixes in 36 ms for $0 LLM tokens.*

## Honoring Creative Intent: Intentional Narrative Exceptions

A naive database validator treats every rule violation as a hard error. Real fiction has ghosts, flashbacks, unreliable narrators, and characters who deliberately break their oaths for dramatic payoff. Every diagnostic in LoreKeeper offers both a **1-Click Fix** (e.g., remove the `artillery` tag or move the event year) and an **Intentional Exception** flow (*Ghost / Resurrection*, *Flashback Framing*, *Deliberate Oath Break*, or *Unreliable Narrator*) that persists across future compiler runs.

![Author-Defined CANON-CUSTOM Rule and Intentional Ghost Exception](screenshots/demo-custom-rule-exception.png)
*Live capture from `/demo`: author-defined `CANON-CUSTOM` rules compile in the same PostgreSQL 17 RPC while Varyn's apparition is preserved as an acknowledged **Ghost / Resurrection** exception.*

## Row-Level Security as a Spoiler Shield

Serialized authors want to share a public wiki with readers without leaking upcoming twists. Instead of duplicating tables or trusting application-level `if` statements, LoreKeeper enforces publishing boundaries directly in PostgreSQL Row-Level Security:

- Creators query with their Amplify Gen 3 Better Auth JWT (`owner_id = (select auth.uid())`) and see private drafts + continuity diagnostics.
- Readers on `/world/shattered-reach` query via the `anon` role, where RLS physically filters to `is_published = true`.

![Spoiler-Safe Public SSR Reader Wiki on Amplify Gen 3](screenshots/public-ssr-wiki.png)
*Live capture from `/world/shattered-reach`: PostgreSQL RLS filters `is_published = true` for the `anon` role, publishing the **Timeline & Vow Checked** wiki with zero leaked drafts.*

## A Real Bug We Hit (and Fixed) in Production

During an automated audit of our live production deployment (`ap-southeast-2`), two subtle data-integrity bugs surfaced immediately:

1. **Duplicate-key HTTP 500 on Sandbox Reset:** `public.event_participants` enforces `unique (event_id, character_id)`. Our seed migration inserted baseline participants with generated UUIDs, while `/api/demo/reset` upserted hardcoded UUIDs with `onConflict: "id"`—causing Postgres to attempt a duplicate insert on `(event_id, character_id)`. Switching the upsert to `onConflict: "event_id,character_id"` without forcing primary-key IDs made reset 100% idempotent.
2. **Legacy Unscoped Draft Leak:** A pre-migration draft event with `demo_session_id IS NULL` was visible to every new visitor's sandbox, producing duplicate posthumous-participation findings. We added a cleanup migration, tightened the RPC filter so anonymous sessions only see published baseline events plus their own `demo_session_id`, added finding deduplication, and wrote a 2-cycle automated smoke test (`npm run smoke`) to guarantee reset and check integrity end to end.

## Optional Layer 2: Amazon Nova Converse + Honest Resilience

We also implemented an optional Amazon Bedrock Converse API pass (`global.amazon.nova-2-lite-v1:0`, Zod-validated `report_canon_contradictions` tool schema, and unit tests). We verified cross-region inference profiles across both `us-east-1` (`us.amazon.nova-lite-v1:0`, `us.amazon.nova-micro-v1:0`, `global.amazon.nova-2-lite-v1:0`) and `ap-southeast-2` (`apac.amazon.nova-lite-v1:0`)—all returning `ValidationException: Operation not allowed`—confirming an account-level Bedrock restriction rather than a region or profile configuration bug. Rather than faking AI output or hiding the failure behind "0 contradictions," a server-side circuit breaker skips doomed calls after the first policy error and displays the exact state plainly—while the live app stands completely on its $0 PostgreSQL 17 compiler.

## Running Cost Breakdown (Observed · Amplify Gen 3 `ap-southeast-2`)

- **Amplify Gen 3 Hosting + Serverless PostgreSQL 17 (Basic / Free Tier, Dec 12 – Dec 21, 2026):** **$0.00 observed** during development and low-traffic hackathon evaluation (scales cleanly within Amplify's pay-as-you-go hosting + serverless Postgres pricing).
- **Marginal Cost per Canon Check (Layer 1 SQL + `CANON-CUSTOM`):** **$0.00** (0 LLM tokens, ~35 ms per RPC).
- **Optional Layer 2 (Amazon Nova Converse, when enabled):** ~$0.0002–$0.0005 per deep prose pass on `nova-2-lite-v1:0`.
