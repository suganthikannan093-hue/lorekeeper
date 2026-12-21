# LoreKeeper — A Continuity Compiler & Spoiler-Safe Wiki for Serialized Fiction

> **Other tools remember your world; LoreKeeper checks whether it still makes sense.**

Built for **serialized-fiction authors and tabletop campaign GMs** publishing recurring chapters or session recaps, LoreKeeper compiles your world's canon in **AWS Amplify Gen 3 PostgreSQL 17**—catching dead commanders in later battles, scenes set in razed or unbuilt cities, broken character vows, and your own custom world rules in milliseconds for **$0 in LLM tokens**, while **PostgreSQL Row-Level Security (RLS)** publishes a spoiler-safe reader wiki without leaking unpublished drafts.

- **Live Demo (No Login Required):** https://lorekeeper-un9njv.amplify.app/demo
- **Live Public Reader Wiki (SSR + RLS):** https://lorekeeper-un9njv.amplify.app/world/shattered-reach
- **Source Repository:** https://github.com/suganthikannan093-hue/lorekeeper
- **Walkthrough Script (< 3 min):** [`docs/DEMO_VIDEO_SCRIPT.md`](docs/DEMO_VIDEO_SCRIPT.md)
- **Builder Center Article:** [`docs/BUILDER_CENTER_ARTICLE.md`](docs/BUILDER_CENTER_ARTICLE.md)
- **AWS Agent Toolkit (`aws-amplify` Skill) Proof:** [`docs/AMPLIFY_SKILL_PROOF.md`](docs/AMPLIFY_SKILL_PROOF.md)

![LoreKeeper 10-Second Live Walkthrough — Paste Prose, Catch CANON-001 & CANON-005, Apply Fix & Ghost Exception, Trigger CANON-CUSTOM, Verify Spoiler-Safe RLS Wiki](docs/screenshots/lorekeeper-demo.gif)
*10-second live production walkthrough from [`/demo`](https://lorekeeper-un9njv.amplify.app/demo) and [`/world/shattered-reach`](https://lorekeeper-un9njv.amplify.app/world/shattered-reach): paste prose with live entity highlights → catch `CANON-001` & `CANON-005` in PostgreSQL 17 ($0 LLM tokens) → apply 1-click fix + **Ghost / Resurrection** Intentional Exception → trigger author-defined `CANON-CUSTOM` rule → verify spoiler-safe public SSR wiki.*

---

## Why LoreKeeper?

World Anvil, Campfire, spreadsheets, and notes apps store lore passively—they never tell you when Chapter 14 contradicts Chapter 3. LoreKeeper never writes a word of prose for you; instead, it treats your world bible as relational data and compiles continuity checks directly inside PostgreSQL 17:

1. **Paste a Chapter Draft (Front Door):** Paste raw prose in `/demo` or Creator Studio. LoreKeeper highlights matched characters, locations, years, and action tags live before saving, compiles the draft into PostgreSQL 17, and flags conflicts immediately.
2. **5 Built-In SQL Rules + Author-Defined Custom Rules (`CANON-CUSTOM`):** Catch posthumous appearances (`CANON-001`), pre-birth appearances (`CANON-002`), destroyed locations (`CANON-003`), unbuilt locations (`CANON-004`), sworn character vows like Elder Mira's Bloodless Oath (`CANON-005`), plus custom constraints you define relationally in `public.canon_rules` (e.g., *"Elder Mira cannot enter Ashfield Basin"*).
3. **1-Click Fixes & Intentional Narrative Exceptions:** Fiction writers break rules on purpose. Apply a 1-click database fix or record an **Intentional Exception** (*Ghost / Resurrection*, *Flashback Framing*, *Deliberate Oath Break*, or *Unreliable Narrator*) that persists across re-runs.
4. **Spoiler-Safe Reader Wiki via PostgreSQL RLS:** Unpublished drafts and continuity warnings stay private in the database; readers browsing `/world/shattered-reach` query via the `anon` role and only ever see published canon.
5. **CSV & Markdown World Bible Import:** Authenticated authors in Creator Studio can batch-import existing Characters, Locations, and Events from CSV or Markdown bullet lists without re-typing forms.

---

## Visual Walkthrough (Live Production Captures)

| PostgreSQL 17 Diagnostics (`CANON-001` & `CANON-005`) | Author-Defined Custom Rules (`CANON-CUSTOM`) & Intentional Exceptions | Spoiler-Safe Public SSR Reader Wiki (PostgreSQL RLS) |
| :---: | :---: | :---: |
| ![LoreKeeper PostgreSQL 17 Continuity Diagnostics — CANON-001 & CANON-005](docs/screenshots/demo-prose-diagnostics.png) | ![CANON-CUSTOM rule and Ghost Intentional Exception](docs/screenshots/demo-custom-rule-exception.png) | ![Public SSR Wiki filtered by PostgreSQL RLS](docs/screenshots/public-ssr-wiki.png) |
| *Compiling the Year 405 Ashfield prose draft catches dead commander Lord Varyn (`CANON-001`) and Elder Mira's Bloodless Oath (`CANON-005`) in 36 ms for $0 LLM tokens.* | *`CANON-CUSTOM` ("Elder Mira cannot enter Ashfield Basin") runs alongside built-in SQL rules, while Varyn's apparition is preserved as an acknowledged **Ghost / Resurrection** exception.* | *[`/world/shattered-reach`](https://lorekeeper-un9njv.amplify.app/world/shattered-reach) serves `is_published = true` canon via the PostgreSQL `anon` role with a **Timeline & Vow Checked** seal and zero leaked drafts.* |

---

## Architecture (AWS Amplify Gen 3 · `ap-southeast-2`)

```text
┌────────────────────────────────────────────────────────────────────────────┐
│  Next.js 16 App Router (SSR Public Wiki + /demo Sandbox + Creator Studio) │
└───────────────┬──────────────────────────────────────────┬─────────────────┘
                │                                          │
     anon role  │ (RLS: is_published = true)               │ authenticated JWT
                ▼                                          ▼ (auth.uid() = owner_id)
┌────────────────────────────────────────────────────────────────────────────┐
│             AWS Amplify Gen 3 · PostgREST + PostgreSQL 17                  │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │  check_deterministic_canon(p_world_id, p_demo_session_id)            │  │
│  │   • CANON-001..005 (Lifespans, Locations, Sworn Vows)    · ~35 ms    │  │
│  │   • CANON-CUSTOM   (Author-defined public.canon_rules)   · $0 tokens │  │
│  │   • Session-isolated per visitor (x-demo-session-id)                 │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
└───────────────────────────────────────┬────────────────────────────────────┘
                                        │ Optional Layer 2 (Circuit-Breaker Gated)
                                        ▼
                       Amazon Bedrock Converse API
                  (global.amazon.nova-2-lite-v1:0 + Zod)
```

---

## Production Live Status

| Component | Status | Details |
| :--- | :--- | :--- |
| **Core SQL Continuity Engine (`CANON-001`–`005` + `CANON-CUSTOM`)** | **Live (~35 ms, $0 tokens)** | Runs inside Amplify Gen 3 PostgreSQL 17 via `SECURITY INVOKER` RPC `public.check_deterministic_canon`. |
| **Paste-a-Chapter Prose Linter + Highlighted Spans** | **Live** | Deterministic entity/year/tag extraction runs locally at $0; works in `/demo` without login. |
| **Author-Defined Custom Canon Rules (`public.canon_rules`)** | **Live** | Relational rule builder (`character_forbids_location`, `character_forbids_tag`, `location_forbids_tag`). |
| **Spoiler-Safe SSR Reader Wiki + Live RLS Split Preview** | **Live** | PostgreSQL RLS enforces `is_published = true` for `anon` readers on `/world/[slug]`. |
| **Optional Deep Prose Pass (Amazon Nova Converse)** | **Implemented & Gated** | Real `ConverseCommand` tool-calling + Zod validator + unit tests; server-side circuit breaker cleanly skips invocation while AWS account Bedrock access is restricted in `ap-southeast-2`. |

---

## Built-In & Custom Rules (`CANON-001` – `CANON-CUSTOM`)

| Rule ID | Contradiction Type | Enforced In | Example |
| :--- | :--- | :--- | :--- |
| `CANON-001` | `posthumous_participation` | PostgreSQL 17 SQL | Lord Varyn Solis (died Year 402) leading a Year 405 siege |
| `CANON-002` | `pre_birth_participation` | PostgreSQL 17 SQL | Character appearing before recorded `birth_year` |
| `CANON-003` | `destroyed_location_conflict` | PostgreSQL 17 SQL | Banquet at Citadel of Khazara (razed Year 402) in Year 405 |
| `CANON-004` | `unbuilt_location_conflict` | PostgreSQL 17 SQL | Event at a city before its `founded_year` |
| `CANON-005` | `sworn_vow_conflict` | PostgreSQL 17 SQL | Elder Mira (`vow_forbids = 'artillery'`) in an `artillery`-tagged scene |
| `CANON-CUSTOM` | `custom_canon_rule` | PostgreSQL 17 SQL | Author-defined rules in `public.canon_rules` (e.g., *"Elder Mira cannot enter Ashfield Basin"*) |

---

## Local Development, Migrations & Verification

```bash
npm install
npm run test     # Unit tests: Zod tool contract, rule IDs, deduplication, circuit breaker
npm run lint     # ESLint (0 warnings)
npm run build    # Production Next.js build
npm run smoke    # 2-cycle live smoke test against /demo (reset -> inject -> check -> fix -> custom rule -> reset)
```

### Database Migrations (PostgreSQL 17 / Amplify Gen 3)

Migrations live in `migrations/` and are applied with the AWS Amplify Gen 3 CLI:

```bash
aws amplifygen3 migration list --env production
aws amplifygen3 deploy --env production
```

### Environment Variables

- `AMPLIFY_BACKEND_URL`, `AMPLIFY_BACKEND_PUBLISHABLE_KEY`, `AMPLIFY_BACKEND_SECRET_KEY`: Provisioned automatically by Amplify Gen 3.
- `BEDROCK_ENABLED`: Optional (`"false"` disables Bedrock calls immediately; automatic 10-minute circuit breaker handles account restrictions).
- `BEDROCK_REGION`: Defaults to `AWS_REGION` or `ap-southeast-2`.
- `BEDROCK_MODEL_ID`: Defaults to `global.amazon.nova-2-lite-v1:0`.

## License

MIT
