# Building LoreKeeper: A Relational Worldbuilding CRM & Hybrid AI Canon Linter on AWS Amplify Gen 3

**Category:** `#personal-expression`  
**Live Demo (Zero Login Required):** https://lorekeeper-un9njv.amplify.app/demo  
**Public SSR Wiki Example:** https://lorekeeper-un9njv.amplify.app/world/shattered-reach  
**GitHub Repository:** `https://github.com/<YOUR-USERNAME>/lorekeeper`

---

## The Problem: Creative Universes Break Under Their Own Weight

Novelists, tabletop RPG game masters, and indie game writers spend months crafting fictional universes—factions, bloodlines, oaths, treaties, cities, and centuries of chronology. Inevitably, canon breaks:

- A commander who died in **Year 402** accidentally leads a vanguard in **Year 405**.
- A lavish victory gala is drafted inside a marble citadel that was **razed three years earlier**.
- A sworn pacifist who took a Bloodless Oath casually orders an artillery barrage in a new chapter.

Flat notes apps (Notion, Obsidian, Google Docs) treat lore as unstructured text. They cannot enforce relational integrity across characters, locations, and timelines—nor can they catch nuanced continuity bugs before a creator publishes to readers.

**LoreKeeper** solves this as a **Worldbuilding CRM & Hybrid Canon Linter** built natively on **AWS Amplify Gen 3**.

---

## Why AWS Amplify Gen 3 Was the Missing Primitive

Amplify Gen 3's shift to managed serverless **PostgreSQL 17**, **PostgREST Data API**, **Row-Level Security (RLS)**, **Managed Better Auth**, and first-party **Amazon Bedrock** integrations maps 1:1 to a relational worldbuilding engine:

1. **PostgreSQL 17 for True Relational Lore:** Worldbuilding is inherently relational (`worlds → factions → characters → character_relationships → locations → events → event_participants → canon_checks`). Foreign keys, composite constraints, and SQL joins replace brittle client-side document parsing.
2. **PostgreSQL Row-Level Security (RLS) for Private Drafts → Public Wikis:** Creators draft unpublished plot twists (`is_published = false`) privately in their studio while publishing verified canon (`is_published = true`) to a server-rendered public wiki at `/world/[slug]`. Isolation is enforced inside PostgreSQL itself—not merely in React UI conditionals—using `owner_id = (select auth.uid())` plus parent-world publication checks across every child table.
3. **Managed Better Auth:** Creators sign up and manage private worlds with cookie-backed sessions (`sessionStore: "cookie"`) verified server-side via `@aws-amplifygen3/auth-js/server`.
4. **First-Party Amazon Bedrock Integration (`aws:bedrock:model`):** Zero static IAM keys or secrets to rotate—Amplify injects scoped runtime credentials automatically so Next.js API routes invoke Bedrock's Converse API directly.

---

## Architecture: The Hybrid Canon Linter (Not Another Chatbot)

Most AI apps wrap an LLM in a chat box. **LoreKeeper** takes an anti-chatbot approach: it treats AI as a **structured continuity compiler** paired with deterministic PostgreSQL math.

```mermaid
flowchart LR
    U[Creator or Judge on /demo] -->|1. Inject or Draft Event| API[Next.js App Router API]
    API -->|2. Write via Amplify Data API| PG[(Amplify Gen 3 PostgreSQL 17 + RLS)]
    U -->|3. Run Hybrid Canon Check| CC[/api/canon-check]
    CC -->|Layer 1: $0 Deterministic SQL RPC| RPC[public.check_deterministic_canon]
    CC -->|Layer 2: Semantic Narrative Check| BR[Amazon Bedrock Converse API + toolConfig]
    RPC -->|Hard Timeline / Death / Destroyed-Location Math| MERGE[Persist Findings in canon_checks]
    BR -->|Strict JSON Schema Tool Output + Zod Validation| MERGE
    MERGE -->|1-Click Fix: Move Year / Mark Flashback / Remove Participant| PG
    PG -->|RLS is_published = true ONLY| WIKI[Public SSR Wiki /world/slug]
```

### Layer 1: Deterministic PostgreSQL 17 SQL RPC (`$0` / ~15ms)
Before spending a single AI token, LoreKeeper calls a `SECURITY INVOKER` PostgreSQL function (`public.check_deterministic_canon(p_world_id)`). In one relational query across `events`, `event_participants`, `characters`, and `locations`, it catches hard mathematical impossibilities:
- **Posthumous Participation:** `event.year > character.death_year` (unless `is_flashback = true`)
- **Pre-Birth Participation:** `event.year < character.birth_year`
- **Destroyed Location Conflict:** `event.year > location.destroyed_year` (unless `is_flashback = true`)
- **Unbuilt Location Conflict:** `event.year < location.founded_year`

Every SQL finding returns an actionable 1-click fix payload (e.g., `move_event_year` to `death_year - 1` or `mark_flashback`).

### Layer 2: Amazon Bedrock Converse API with Strict Tool Calling
Numbers alone can't catch narrative hypocrisy—like sworn pacifist **Elder Mira Oakhaven** directing siege artillery, or sworn enemies **Kaelen Thorne** and **Sera Dain** warmly toasting as allies.

Instead of fragile prompt engineering ("please output JSON"), Layer 2 uses the **Amazon Bedrock Converse API (`ConverseCommand`) with `toolConfig` and `toolChoice: { tool: { name: "report_canon_contradictions" } }`** paired with Zod schema validation. Bedrock is forced to return strictly typed continuity findings (`severity`, `contradiction_type`, `evidence`, `suggested_fix_action`) that render alongside SQL findings in one unified **Hybrid Canon Linter** panel. If Bedrock is throttled or unavailable, Layer 1 still runs cleanly and the UI surfaces clear telemetry.

---

## Judge-First Design: Zero-Friction `/demo` Playground

To eliminate login fatigue during evaluation, `/demo` boots straight into a pre-seeded dark-fantasy universe, **The Shattered Reach** (3 factions, 5 locations, 8 characters, 7 typed relationships, 6 canon events):

1. Click **1. Inject Contradiction** (*Battle of Ashfield, Year 405* or *Victory Banquet at Khazara, Year 406*)—creates a private draft (`is_published = false`) that remains invisible on the public wiki (`/world/shattered-reach`).
2. Click **2. Run Hybrid Canon Check**—watch Layer 1 PostgreSQL SQL and Layer 2 Bedrock Tool Calling run in parallel and report exact timings.
3. Click **3. Apply 1-Click Fix**—mutates the relational record in PostgreSQL, then re-runs the linter to confirm **0 open contradictions**.
4. Click **Reset Demo** anytime to restore the clean 6-event baseline.

---

## Building with the AWS Agent Toolkit (`aws-amplify` Skill)

LoreKeeper was engineered end-to-end with the official **AWS Agent Toolkit** (`aws-amplify` v3 skill):

```bash
aws agent-toolkit add-skill --skill-name aws-amplify
```

Using the `aws-amplify` skill's Gen 3 reference guides ensured:
- Proper `amplify.jsonc` fullstack + Better Auth configuration (`emailAndPassword.enabled: true`)
- `SECURITY INVOKER` SQL RPCs and `(select auth.uid())` RLS policies with explicit `anon`/`authenticated` table grants
- SigV4-authenticated admin routes (`@aws-amplifygen3/backend-client-js` + `fromNodeProviderChain()`) with zero hardcoded database secrets
- First-party Bedrock integration (`aws amplifygen3 integration create --type aws:bedrock:model`) and multi-environment deploys (`preview` → `production`)
- A scheduled GitHub Actions health ping (`.github/workflows/keep-alive.yml`) hitting `/api/health` every 3 days so the Amplify Basic backend stays warm throughout judging.

---

## Transparent Cost-to-Run Estimate

LoreKeeper is engineered to run comfortably on the **AWS Amplify Basic (`$0/mo`)** tier with ultra-low inference cost:

| Component | Service / Tier | Est. Usage (Hackathon / 1,000 Demo Runs) | Est. Monthly Cost |
| :--- | :--- | :--- | :--- |
| **Next.js SSR Hosting & CDN** | AWS Amplify Gen 3 Basic | Included free tier bandwidth & compute | **$0.00 / mo** |
| **PostgreSQL 17 + PostgREST + RLS** | AWS Amplify Gen 3 Managed Backend | Serverless scale-to-zero, 8 normalized tables | **$0.00 / mo** |
| **Authentication** | AWS Amplify Gen 3 Managed Better Auth | Email/password sessions, cookie store | **$0.00 / mo** |
| **Layer 1 Deterministic Linter** | PostgreSQL 17 SQL RPC (`check_deterministic_canon`) | 1,000 runs (~15ms each, 0 AI tokens) | **$0.00 / mo** |
| **Layer 2 Narrative Linter** | Amazon Bedrock (`Amazon Nova 2 Lite` / `Nova Lite`) | ~1,500 input + ~350 output tokens per check (~1,000 checks) | **~$0.10 – $0.55** |
| **Keep-Alive Ping** | GitHub Actions cron (every 3 days to `/api/health`) | 10 runs/month (<1 min total) | **$0.00 / mo** |
| **Total** | | | **<$1 / month** |

---

## What's Next

- **Multi-Author Collaborative Worlds:** Share worlds across a tabletop group using PostgreSQL RLS collaborator roles.
- **Canon Snapshots & Alternate Timelines:** Fork an entire fictional universe using Amplify Gen 3's relational database branching.
- **Export to Markdown / EPUB Series Bible:** One-click export of verified, contradiction-free canon.

Try **LoreKeeper** live in 60 seconds—no sign-up required—at `/demo`, and explore the public canon wiki at `/world/shattered-reach`.
