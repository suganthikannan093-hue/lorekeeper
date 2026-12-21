# Building LoreKeeper: A Continuity Compiler & Spoiler-Proof Wiki on AWS Amplify Gen 3

**Category:** `#personal-expression`  
**Live Demo (No Sign-Up Required):** https://lorekeeper-un9njv.amplify.app/demo  
**Public SSR Wiki Example:** https://lorekeeper-un9njv.amplify.app/world/shattered-reach  
**GitHub Repository:** https://github.com/suganthikannan093-hue/lorekeeper

---

## The Creator Problem: Worlds Break Before Chapter 12

Every novelist, tabletop RPG Game Master, and indie game writer hits the same wall once a fictional universe grows past a hundred notes. You draft an intense Chapter 12 battle scene—and only after publishing (or halfway through Friday night's tabletop session) does a reader point out that the commander leading the vanguard died three years earlier in Chapter 4, the victory banquet is set inside a citadel razed in the prologue, or a sworn pacifist just ordered an artillery barrage. Worse, if you share a campaign wiki with players or beta readers, one accidental paste leaks next month's plot twist.

Flat notes apps (Notion, Obsidian, Google Docs) treat lore as unstructured text. They cannot enforce relational integrity across lifespans, founding dates, ruins, and allegiances—and wrapping a generic AI chatbot around a markdown folder still hallucinates dates and can't mutate your world state safely. The "aha" moment behind **LoreKeeper** was realizing worldbuilders don't need another AI chat box; they need a **continuity compiler**—like VS Code's linter for fiction—paired with a **spoiler-proof wiki** enforced by the database itself.

---

## Why AWS Amplify Gen 3 Was the Exact Primitive

AWS Amplify Gen 3's shift to managed serverless **PostgreSQL 17**, **PostgREST Data API**, **Row-Level Security (RLS)**, **Managed Better Auth**, and first-party **Amazon Bedrock** integrations maps 1:1 to a relational worldbuilding engine:

1. **PostgreSQL 17 for True Relational Lore:** Worldbuilding is a relational graph (`worlds → factions → characters → character_relationships → locations → events → event_participants → canon_checks`). Foreign keys, composite constraints, and SQL joins replace brittle document parsing.
2. **PostgreSQL Row-Level Security (RLS) as a Creator Spoiler Shield:** Creators draft unpublished plot twists (`is_published = false`) privately while serving published canon (`is_published = true`) as a clean server-rendered encyclopedia at `/world/[slug]`. Isolation is enforced inside PostgreSQL using `owner_id = (select auth.uid())` plus parent-world publication checks across every child table—not merely hidden with React conditionals.
3. **Managed Better Auth:** Creators sign in at `/dashboard` with cookie-backed sessions (`sessionStore: "cookie"`) verified server-side via `@aws-amplifygen3/auth-js/server`.
4. **First-Party Amazon Bedrock Integration (`aws:bedrock:model`):** Scoped runtime credentials are injected automatically with zero static IAM keys to rotate.

---

## Architecture: A SQL-First Continuity Compiler (Not Another Chatbot)

Most AI apps slap a chat prompt onto a database. **LoreKeeper** runs a **SQL-first sequential two-layer pipeline**—deliberately executing deterministic `$0` PostgreSQL math *before* spending a single foundation-model token, then passing `already_detected_by_sql` into Amazon Bedrock so the LLM never wastes tokens duplicating timeline arithmetic.

```mermaid
flowchart LR
    U[Creator or Judge on /demo] -->|1. Inject or Paste Prose| API[Next.js App Router API]
    API -->|2. Write Session-Scoped Draft| PG[(Amplify Gen 3 PostgreSQL 17 + RLS)]
    U -->|3. Run Hybrid Canon Check| CC[/api/canon-check]
    CC -->|Layer 1: $0 Deterministic SQL First| RPC[public.check_deterministic_canon]
    RPC -->|Hard Math Findings + already_detected_by_sql| BR[Layer 2: Amazon Nova Converse + toolConfig]
    RPC --> MERGE[Persist Findings in canon_checks]
    BR -->|Zod-Validated JSON Tool Output| MERGE
    MERGE -->|1-Click Fix: Move Year / Mark Flashback / Remove Participant| PG
    PG -->|Anon RLS: is_published = true ONLY| WIKI[Public SSR Wiki /world/slug]
```

### Layer 1: Deterministic PostgreSQL 17 SQL RPC (`$0`)
Before invoking Bedrock, LoreKeeper calls a `SECURITY INVOKER` PostgreSQL 17 function (`public.check_deterministic_canon(p_world_id, p_demo_session_id)`). In a single relational query across `events`, `event_participants`, `characters`, and `locations`, it catches four hard mathematical impossibilities:
- **Posthumous Participation:** `event.year > character.death_year` (unless `is_flashback = true`)
- **Pre-Birth Participation:** `event.year < character.birth_year`
- **Destroyed Location Conflict:** `event.year > location.destroyed_year` (unless `is_flashback = true`)
- **Unbuilt Location Conflict:** `event.year < location.founded_year` (unless `is_flashback = true`)

Every SQL finding returns a structured 1-click relational fix payload (`move_event_year` or `mark_flashback`). Exact measured `sqlLatencyMs` and `bedrockLatencyMs` are displayed live in the `/demo` telemetry strip on every run.

### Layer 2: Amazon Nova Converse Tool Calling + Graceful Degradation
Math alone cannot catch narrative hypocrisy—like sworn pacifist **Elder Mira Oakhaven** directing siege artillery, or sworn enemies **Kaelen Thorne** and **Sera Dain** warmly toasting as allies.

Layer 2 uses the **Amazon Bedrock Converse API (`ConverseCommand`)** targeting `global.amazon.nova-2-lite-v1:0` with strict `toolConfig` and `toolChoice: { tool: { name: "report_canon_contradictions" } }`, validated with **Zod**. There is zero fragile markdown parsing.

Just as importantly, LoreKeeper is engineered for **honest, resilient degradation**: if an AWS account's Bedrock model access is throttled or pending authorization, Layer 1 SQL still completes at `$0`, the UI never shows a misleading green "Verified" checkmark, and the collapsible **Inspect Compiler Payload** drawer exposes the live `bedrockStatus`, the exact `report_canon_contradictions` schema, and an explicitly labeled simulated preview toggle.

---

## Judge-First Design: Isolated `/demo` Sandbox & Live RLS Proof

Every browser visiting `/demo` receives an isolated `demo_session_id` so concurrent judges never overwrite each other's drafts, and seeded canon events in **The Shattered Reach** are protected from anonymous deletion:

1. **Inject a Contradiction (or Paste Raw Prose):** Click **Inject #1: Ashfield Paradox** or paste a paragraph into the **Prose-to-PostgreSQL Linter** tab to create a private draft (`is_published = false`).
2. **Verify the Live RLS Spoiler Shield:** Watch the side-by-side **Author Draft View vs. Public Reader Wiki (Live Anon RLS)** card prove that PostgreSQL's `anon` role returns only the 6 published events while hiding your private draft.
3. **Run Hybrid Canon Check & Apply a 1-Click Fix:** Inspect real per-layer timings (`sqlLatencyMs` vs. `bedrockLatencyMs`), apply a 1-click relational mutation in Postgres, and watch the **Relationship Graph** conflict overlay clear.
4. **Reset My Sandbox:** Restores your isolated session cleanly without affecting any other visitor.

---

## Built with the AWS Agent Toolkit (`aws-amplify` Skill)

LoreKeeper was built end-to-end using the official **AWS Agent Toolkit** `aws-amplify` Gen 3 skill:

```bash
aws agent-toolkit add-skill --skill-name aws-amplify
```

See [`docs/AMPLIFY_SKILL_PROOF.md`](https://github.com/suganthikannan093-hue/lorekeeper/blob/main/docs/AMPLIFY_SKILL_PROOF.md) for the exact mapping of skill-guided patterns across `amplify.jsonc`, `migrations/`, `SECURITY INVOKER` RPCs, `(select auth.uid())` RLS policies, SigV4 `service_role` clients, and Better Auth cookie sessions.

---

## Transparent Cost-to-Run Estimate

LoreKeeper is designed to stay comfortably within **AWS Amplify Basic (`$0/mo`)** with minimal inference spend:

| Component | Service / Tier | Est. Usage (1,000 Demo Runs / Month) | Est. Monthly Cost |
| :--- | :--- | :--- | :--- |
| **Next.js SSR Hosting & CDN** | AWS Amplify Gen 3 Basic | Free tier bandwidth & compute | **$0.00 / mo** |
| **PostgreSQL 17 + PostgREST + RLS** | AWS Amplify Gen 3 Managed Backend | Serverless scale-to-zero, 8 normalized tables | **$0.00 / mo** |
| **Authentication** | AWS Amplify Gen 3 Managed Better Auth | Email/password sessions, cookie store | **$0.00 / mo** |
| **Layer 1 Deterministic Compiler** | PostgreSQL 17 SQL RPC (`check_deterministic_canon`) | 1,000 runs, 0 AI tokens | **$0.00 / mo** |
| **Layer 2 Narrative Audit** | Amazon Bedrock (`global.amazon.nova-2-lite-v1:0`) | ~1,500 input + ~350 output tokens per run | **~$0.10 – $0.55** |
| **Keep-Alive Ping** | GitHub Actions cron (every 3 days to `/api/health`) | 10 runs/month (<1 min total) | **$0.00 / mo** |
| **Total** | | | **<$1 / month** |

---

## Try It Live

- **Live Isolated Demo (No Sign-Up):** https://lorekeeper-un9njv.amplify.app/demo
- **Public Spoiler-Proof SSR Wiki:** https://lorekeeper-un9njv.amplify.app/world/shattered-reach
- **Source Code:** https://github.com/suganthikannan093-hue/lorekeeper
