# AWS Agent Toolkit (`aws-amplify` Skill) Proof

LoreKeeper was designed, scaffolded, migrated, and deployed using the **AWS Agent Toolkit `aws-amplify` skill** for **AWS Amplify Gen 3**.

- **Repository:** https://github.com/suganthikannan093-hue/lorekeeper
- **Live Demo (No Login):** https://lorekeeper-un9njv.amplify.app/demo
- **Public SSR Wiki:** https://lorekeeper-un9njv.amplify.app/world/shattered-reach

---

## 1. Native Amplify Gen 3 Manifest (`amplify.jsonc`)

LoreKeeper uses the Gen 3 `amplify.jsonc` manifest (zero Gen 2 `amplify/data/resource.ts`, AppSync GraphQL, or DynamoDB leftovers):

- **Hosting:** Next.js 16 App Router SSR (`frontend: { framework: "nextjs" }`)
- **Database & Data API:** Managed Serverless PostgreSQL 17 + PostgREST Data API (`@aws-amplifygen3/db-js`, `@aws-amplifygen3/postgrest-js`, `@aws-amplifygen3/backend-client-js`)
- **Authentication:** Managed Better Auth (`@aws-amplifygen3/auth-js`)
- **AI Integration:** First-party Amazon Bedrock Runtime Converse API (`@aws-sdk/client-bedrock-runtime`, `global.amazon.nova-2-lite-v1:0`)

---

## 2. How Amplify Gen 3 Managed Better Auth Maps to PostgreSQL `auth.uid()`

To avoid any confusion with Supabase ports: in AWS Amplify Gen 3, Managed Better Auth issues signed JWTs that the built-in PostgREST Data API verifies on every request, populating PostgreSQL's session identity helper `auth.uid()`.

LoreKeeper relies on this native Gen 3 pipeline for two guarantees:
1. **Owner-scoped writes:** `owner_id = auth.uid()` on `worlds`, `factions`, `locations`, `characters`, `events`, `event_participants`, `character_relationships`, and `canon_checks`.
2. **Spoiler-proof anonymous reads:** Unauthenticated requests use the PostgreSQL `anon` role (`createAnonServerClient()`), where RLS strictly enforces `is_published = true`, hiding private drafts from `/world/shattered-reach` and `GET /api/demo/world?view=public`.

---

## 3. SQL Migrations Generated & Applied via `aws amplifygen3`

| Migration File | Purpose |
| :--- | :--- |
| `migrations/20261212162108_create_lorekeeper_core_schema.sql` | Normalized relational schema + initial `public.check_deterministic_canon` `SECURITY INVOKER` RPC |
| `migrations/20261212162115_add_lorekeeper_rls_policies_and_grants.sql` | Row-Level Security policies for `authenticated` owners and `anon` public wiki readers |
| `migrations/20261212162119_seed_shattered_reach_demo_world.sql` | Seeded dark-fantasy world (*The Shattered Reach*: 3 factions, 5 locations, 8 characters, 6 events, 7 relationships) |
| `migrations/20261212181242_tighten_child_table_rls_world_published.sql` | Tightened child-table RLS so unpublished worlds never leak child records |
| `migrations/20261221120000_demo_isolation_and_founded_year.sql` | `demo_session_id` isolation for concurrent judges + `locations.founded_year` (`CANON-004`) |
| `migrations/20261221140000_vows_and_exceptions.sql` | `characters.vow_forbids`, `events.event_tags`, `canon_checks` Intentional Exceptions, and `CANON-005` (`sworn_vow_conflict`) |

---

## 4. Verification Commands

```bash
npm ci
npm test          # 8/8 unit tests: Zod Bedrock tool schema, CANON-001..005 rule IDs, circuit breaker
npx tsc --noEmit  # Strict TypeScript check
npm run lint      # ESLint (0 errors, 0 warnings)
npm run build     # Next.js 16 production build
```
