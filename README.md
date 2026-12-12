# LoreKeeper — Relational Worldbuilding CRM & Hybrid AI Canon Linter

**Built for the AWS Amplify Your Ideas Hackathon (`#personal-expression`)**

- **Live Demo (No Login Required):** https://lorekeeper-un9njv.amplify.app/demo
- **Public SSR Wiki Example:** https://lorekeeper-un9njv.amplify.app/world/shattered-reach

LoreKeeper helps fiction authors, tabletop RPG Dungeon Masters, and indie game writers keep sprawling fictional universes consistent. Built natively on **AWS Amplify Gen 3** (Serverless PostgreSQL 17, PostgREST Data API, Row-Level Security, Managed Better Auth) and **Amazon Bedrock Converse API (Tool Calling)**.

---

## Key Features

- **Zero-Friction Judge Playground (`/demo`):** Explore *The Shattered Reach* (3 factions, 8 characters, 5 locations, 6 canon events) with no signup required. Click **Inject Contradiction**, run the **Hybrid Canon Linter**, apply a **1-click fix**, and verify zero open contradictions.
- **Hybrid SQL + Amazon Bedrock Canon Linter (`/api/canon-check`):**
  - **Layer 1 — Deterministic PostgreSQL 17 RPC (`public.check_deterministic_canon`):** Runs fast, `$0` relational SQL joins directly inside Postgres to catch hard lifespan (`event.year > character.death_year`), pre-birth, and destroyed-location conflicts.
  - **Layer 2 — Amazon Bedrock Converse Tool Calling (`toolConfig`):** Enforces a strict JSON schema (`report_canon_contradictions`) so Bedrock reliably detects nuanced narrative contradictions (sworn pacifist vows, deep rivalries, allegiance clashes) with zero fragile markdown parsing.
- **Private Drafts → Public SSR Wiki via Native PostgreSQL RLS (`/world/[slug]`):**
  - Unpublished drafts (`is_published = false`) and continuity findings (`canon_checks`) stay strictly private to the creator via `(select auth.uid()) = owner_id`.
  - Published canon (`is_published = true`) renders publicly via Next.js App Router SSR with zero custom auth middleware.
- **Interactive Relational World Graph:** Visualizes characters, faction allegiances, lifespans, and labeled relationship edges directly from PostgreSQL foreign keys.
- **Creator Studio (`/dashboard` & `/worlds/[id]`):** Email/password auth via Amplify Gen 3 Managed Better Auth, full world creation, character management, draft/published RLS toggles, and on-demand Canon Checks.

---

## Architecture

```
Next.js App Router (Amplify Gen 3 Hosting)
 ├── Browser SDK (@aws-amplifygen3/backend-client-js, cookie sessionStore)
 │    └── Amplify Gen 3 Managed Better Auth + PostgREST Data API (RLS Enforced)
 ├── Server Routes (/api/canon-check, /api/demo/*, /api/health)
 │    ├── PostgreSQL 17 RPC: public.check_deterministic_canon(world_id)
 │    └── Amazon Bedrock Converse API (First-Party Integration, Tool Calling)
 └── Public SSR Wiki (/world/[slug]) → anon-role RLS reads (is_published = true)
```

### Database Migrations (`migrations/`)
1. `*_create_lorekeeper_core_schema.sql` — 8 normalized tables (`worlds`, `factions`, `locations`, `characters`, `events`, `event_participants`, `character_relationships`, `canon_checks`) + `SECURITY INVOKER` SQL Canon RPC.
2. `*_add_lorekeeper_rls_policies_and_grants.sql` — Strict PostgreSQL RLS policies and explicit `anon` / `authenticated` role grants.
3. `*_seed_shattered_reach_demo_world.sql` — Seed data for *The Shattered Reach* demo universe.
4. `*_tighten_child_table_rls_world_published.sql` — Hardens child-table `SELECT` policies so child rows marked `is_published = true` remain private whenever their parent world is unpublished.

---

## Quick Start

### Prerequisites
- Node.js 24+ and npm 10+
- AWS CLI v2 (`v2.36.0+` with `aws amplifygen3` and `aws agent-toolkit`)
- Docker or Finch (for local PostgreSQL 17 backend)

### 1. Install dependencies & AWS Amplify Agent Skill
```bash
npm install
aws agent-toolkit add-skill --skill-name aws-amplify
```

### 2. Run locally (PostgreSQL 17 + Auth + Data API + Next.js)
```bash
# If using Finch instead of Docker:
export AWS_AMPLIFY_CONTAINER_RUNTIME=finch

aws amplifygen3 local run
```
Migrations in `migrations/` apply automatically on boot, seeding *The Shattered Reach* at `/demo` and `/world/shattered-reach`.

### 3. Deploy to AWS Amplify Gen 3
```bash
aws login
aws amplifygen3 create --name lorekeeper

# Connect first-party Amazon Bedrock integration (no static credentials in code)
aws amplifygen3 integration connect bedrock \
  --name lorekeeper-bedrock \
  --app lorekeeper \
  --arn arn:aws:bedrock:us-east-1:<account-id>:inference-profile/us.amazon.nova-pro-v1:0 \
  --env preview --env production

# Deploy preview & audit PostgreSQL RLS
aws amplifygen3 deploy
aws amplifygen3 db lint --env preview --fail-on error
```

---

## Operational Safeguards
- **Free-Tier Keep-Alive:** Amplify Gen 3 free-tier backends pause after 7 days of zero traffic. `.github/workflows/keep-alive.yml` pings `/api/health` every 3 days to keep the live URL warm throughout judging.
- **Public Demo Rate Limiting:** `/api/canon-check` and `/api/demo/*` enforce per-IP rate limits to protect Bedrock token budgets.
