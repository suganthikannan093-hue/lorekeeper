# AWS Agent Toolkit `aws-amplify` Skill Proof

This document provides verifiable, file-level evidence that **LoreKeeper** was built natively on **AWS Amplify Gen 3** using the official **AWS Agent Toolkit `aws-amplify` skill** (`aws agent-toolkit add-skill --skill-name aws-amplify`).

- **GitHub Repository:** https://github.com/suganthikannan093-hue/lorekeeper
- **Live Deployment:** https://lorekeeper-un9njv.amplify.app/demo

---

## 1. Amplify Gen 3 Fullstack Configuration (`amplify.jsonc`)

LoreKeeper uses the Gen 3 `amplify.jsonc` manifest (zero Gen 2 `amplify/data/resource.ts`, AppSync GraphQL, or DynamoDB leftovers):

- **File:** [`amplify.jsonc`](../amplify.jsonc)
- **Deploy Adapter:** `npx @aws-amplifygen3/adapter-nextjs` outputting to `.amplify`
- **Environments:** `production` and `preview`
- **Managed Better Auth:** `backend.auth.appName = "LoreKeeper"`, `emailAndPassword.enabled = true`, `minPasswordLength = 8`

## 2. Official `@aws-amplifygen3/*` SDK Packages

- **File:** [`package.json`](../package.json)
- Dependencies installed directly from the Amplify Gen 3 SDK suite:
  - `@aws-amplifygen3/auth-js`
  - `@aws-amplifygen3/backend-client-js`
  - `@aws-amplifygen3/db-js`
  - `@aws-amplifygen3/postgrest-js`

## 3. PostgreSQL 17 Migrations, `SECURITY INVOKER` RPCs & RLS Hardening

All schema and security rules follow the `aws-amplify` Gen 3 PostgreSQL skill guidelines (explicit `owner_id = (select auth.uid())`, `set search_path = ''`, `security invoker`, and explicit `anon` / `authenticated` grants):

| Migration File | Gen 3 Skill Pattern Demonstrated |
| :--- | :--- |
| [`migrations/20261212162108_create_lorekeeper_core_schema.sql`](../migrations/20261212162108_create_lorekeeper_core_schema.sql) | 8 normalized PostgreSQL 17 tables with `enable row level security` + `SECURITY INVOKER` RPC `public.check_deterministic_canon` with `set search_path = ''`. |
| [`migrations/20261212162115_add_lorekeeper_rls_policies_and_grants.sql`](../migrations/20261212162115_add_lorekeeper_rls_policies_and_grants.sql) | Owner-scoped `(select auth.uid())` RLS policies and explicit `grant select/insert/update/delete` to `anon` and `authenticated`. |
| [`migrations/20261212162119_seed_shattered_reach_demo_world.sql`](../migrations/20261212162119_seed_shattered_reach_demo_world.sql) | Idempotent (`on conflict do nothing`) seed migration for *The Shattered Reach*. |
| [`migrations/20261212181242_tighten_child_table_rls_world_published.sql`](../migrations/20261212181242_tighten_child_table_rls_world_published.sql) | Hardens child-table `SELECT` policies so published child rows never leak when their parent world is unpublished. |
| [`migrations/20261221120000_demo_isolation_and_founded_year.sql`](../migrations/20261221120000_demo_isolation_and_founded_year.sql) | Adds `demo_session_id` isolation, `locations.founded_year`, and the 4th deterministic check in `public.check_deterministic_canon(uuid, text)`. |

## 4. SigV4 Admin Client & Cookie-Backed Server Auth

- **File:** [`src/lib/amplify-server.ts`](../src/lib/amplify-server.ts)
  - `createAnonServerClient()` uses `AMPLIFY_BACKEND_URL` + `AMPLIFY_BACKEND_PUBLISHABLE_KEY` so `/world/[slug]` and `/api/demo/world?view=public` strictly obey PostgreSQL RLS as the `anon` role.
  - `createServiceServerClient()` authenticates via `fromNodeProviderChain()` (AWS SigV4, zero static secret keys).
  - `getServerSessionUser()` reads Managed Better Auth cookies via `createServerAuth({ baseUrl: `${url}/auth`, cookies })`.
- **File:** [`src/lib/amplify.ts`](../src/lib/amplify.ts)
  - Browser client configured with `sessionStore: "cookie"` so SSR routes and API handlers share the authenticated session seamlessly.

## 5. First-Party Amazon Bedrock Converse Tool Calling

- **File:** [`src/lib/canon-linter.ts`](../src/lib/canon-linter.ts)
  - Invokes `BedrockRuntimeClient` using `fromNodeProviderChain()` (zero static IAM keys), targeting `global.amazon.nova-2-lite-v1:0` via `ConverseCommand` with `toolConfig` (`report_canon_contradictions`) and Zod schema validation.

## 6. Commit Trail

- `69fb5aa` — Initial Amplify Gen 3 fullstack scaffold, Postgres 17 RLS migrations, and Hybrid Bedrock Canon Linter
- `bb6436b` — Configure `backend.auth.appName` in `amplify.jsonc`
- `13491ef` — Harden child-table RLS policies and add Builder Center article & demo script
- `b7a7a32` — Wire live Amplify URL into docs and keep-alive GitHub Actions workflow
- `03d3c89` — Add Prose-to-PostgreSQL scene linter, live graph conflict overlay, and Creator Studio builders
- `feat/hackathon-95-upgrades` — Add `demo_session_id` isolation, `locations.founded_year` 4th SQL check, live RLS split preview, per-layer telemetry, inspectable Bedrock payload drawer, and submission polish
