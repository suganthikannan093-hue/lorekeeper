# LoreKeeper — Continuity Compiler & Spoiler-Proof Wiki for Worldbuilders

**AWS Amplify Your Ideas Hackathon Entry (`#personal-expression`)**

- **Live Isolated Demo (No Sign-Up):** https://lorekeeper-un9njv.amplify.app/demo
- **Public SSR Wiki (Live RLS):** https://lorekeeper-un9njv.amplify.app/world/shattered-reach
- **Production Landing Page:** https://lorekeeper-un9njv.amplify.app
- **GitHub Repository:** https://github.com/suganthikannan093-hue/lorekeeper

**LoreKeeper** is a continuity compiler and spoiler-proof wiki for novelists, tabletop RPG Game Masters, and indie game writers—built natively on **AWS Amplify Gen 3** (Serverless PostgreSQL 17, PostgREST Data API, Row-Level Security, Managed Better Auth) and **Amazon Bedrock Converse API** (`global.amazon.nova-2-lite-v1:0`).

Instead of wrapping another generic AI chatbot around markdown notes, LoreKeeper treats worldbuilding as a relational database and compiles continuity errors into structured finding cards with **1-click PostgreSQL fixes**.

---

## Key Features

- **Isolated Judge Playground (`/demo`):** Explore *The Shattered Reach* (3 factions, 5 locations, 8 characters, 7 relationships, 6 canon events) with zero signup. Each browser gets an isolated `demo_session_id` so concurrent visitors never overwrite each other, and seeded canon events are protected from accidental deletion.
- **SQL-First Hybrid Continuity Compiler (`/api/canon-check`):**
  - **Layer 1 — `$0` Deterministic PostgreSQL 17 RPC (`public.check_deterministic_canon`):** Runs first inside Postgres to catch 4 hard math paradoxes—**posthumous participation**, **pre-birth participation**, **destroyed-location conflicts**, and **unbuilt-location conflicts** (`event.year < location.founded_year`)—with 1-click relational fixes.
  - **Layer 2 — Amazon Nova Converse Tool Calling (`global.amazon.nova-2-lite-v1:0`):** Enforces the strict `report_canon_contradictions` JSON schema via `toolConfig` + **Zod** validation to catch nuanced narrative hypocrisy (pacifist oaths, deep rivalries, allegiance clashes). Passes `already_detected_by_sql` so Nova never wastes tokens repeating Layer 1 math.
  - **Real Per-Layer Telemetry & Payload Inspector:** Displays measured `sqlLatencyMs` vs. `bedrockLatencyMs` and a collapsible **Inspect Compiler Payload** drawer. When an AWS account's Bedrock authorization is pending, Layer 1 SQL stays 100% live, the UI surfaces an explicit amber degraded state (never a false-green checkmark), and judges can toggle a clearly labeled simulated Nova preview inside the drawer.
- **Author Draft vs. Public Reader Wiki (Live PostgreSQL RLS Spoiler Shield):**
  - Unpublished drafts (`is_published = false`) and continuity findings (`canon_checks`) remain hidden from readers at the database row level via PostgreSQL RLS.
  - Verify it live inside `/demo` with the side-by-side **Author Draft View vs. Public Reader Wiki (`anon` RLS)** preview, or visit [`/world/shattered-reach`](https://lorekeeper-un9njv.amplify.app/world/shattered-reach).
- **Prose-to-PostgreSQL Scene Linter (`/api/prose-lint`):** Paste raw story prose and extract structured characters, location, year, and flashback metadata directly into PostgreSQL, then lint immediately.
- **Live Relationship Graph with Conflict Overlay:** Visualizes characters, factions, lifespans, typed relationship edges, and real-time red conflict highlights from open `canon_checks`.
- **Creator Studio (`/dashboard` & `/worlds/[id]`):** Email/password auth via Amplify Gen 3 Managed Better Auth, full world/faction/location/character/event builders, and per-event publish toggles.

---

## Documentation & Hackathon Deliverables

- **Build Article (500+ words + running cost):** [`docs/BUILDER_CENTER_ARTICLE.md`](docs/BUILDER_CENTER_ARTICLE.md)
- **Demo Video Script (<3 min):** [`docs/DEMO_VIDEO_SCRIPT.md`](docs/DEMO_VIDEO_SCRIPT.md)
- **AWS Agent Toolkit `aws-amplify` Skill Proof:** [`docs/AMPLIFY_SKILL_PROOF.md`](docs/AMPLIFY_SKILL_PROOF.md)

---

## Architecture

```
Next.js App Router (Amplify Gen 3 Hosting)
 ├── Browser SDK (@aws-amplifygen3/backend-client-js, cookie sessionStore)
 │    └── Amplify Gen 3 Managed Better Auth + PostgREST Data API (RLS Enforced)
 ├── Server Routes (/api/canon-check, /api/prose-lint, /api/demo/*, /api/health)
 │    ├── Layer 1 ($0): PostgreSQL 17 RPC public.check_deterministic_canon(world_id, demo_session_id)
 │    └── Layer 2: Amazon Bedrock Converse API (global.amazon.nova-2-lite-v1:0, toolConfig + Zod)
 └── Public SSR Wiki (/world/[slug]) → anon-role RLS reads (is_published = true ONLY)
```

### Database Migrations (`migrations/`)
1. `20261212162108_create_lorekeeper_core_schema.sql` — 8 normalized tables + initial `SECURITY INVOKER` SQL Canon RPC.
2. `20261212162115_add_lorekeeper_rls_policies_and_grants.sql` — Strict PostgreSQL RLS policies and explicit `anon` / `authenticated` grants.
3. `20261212162119_seed_shattered_reach_demo_world.sql` — Seed data for *The Shattered Reach* demo world.
4. `20261212181242_tighten_child_table_rls_world_published.sql` — Hardens child-table `SELECT` RLS policies against parent-world publication state.
5. `20261221120000_demo_isolation_and_founded_year.sql` — Adds `demo_session_id` isolation for concurrent `/demo` visitors, backfills `locations.founded_year`, and upgrades `check_deterministic_canon` with the 4th deterministic check (**Unbuilt Location Conflict**).

---

## Running Cost

Runs on **AWS Amplify Gen 3 Basic (`$0/mo`)** + scale-to-zero PostgreSQL 17 + `$0` Layer 1 SQL checks + `~$0.10–$0.55/mo` for 1,000 Amazon Nova 2 Lite Layer 2 audits (**<$1/month total**). Full breakdown in [`docs/BUILDER_CENTER_ARTICLE.md`](docs/BUILDER_CENTER_ARTICLE.md).

---

## Quick Start

### Prerequisites
- Node.js 20+ (24+ recommended) and npm 10+
- AWS CLI v2 (`v2.36.0+` with `aws amplifygen3` and `aws agent-toolkit`)
- Docker or Finch (for local PostgreSQL 17 backend)

### 1. Install dependencies & AWS Amplify Agent Skill
```bash
npm ci
aws agent-toolkit add-skill --skill-name aws-amplify
```

### 2. Run locally (PostgreSQL 17 + Auth + Data API + Next.js)
```bash
aws amplifygen3 local run
# In a second terminal:
aws amplifygen3 local migration apply
npm run dev
```

### 3. Deploy to AWS Amplify Gen 3
```bash
aws amplifygen3 integration create \
  --type aws:bedrock:model \
  --arn arn:aws:bedrock:us-east-1:<account-id>:inference-profile/global.amazon.nova-2-lite-v1:0 \
  --env production

aws amplifygen3 deploy --env production
```

---

## License

MIT — see [`LICENSE`](LICENSE).
