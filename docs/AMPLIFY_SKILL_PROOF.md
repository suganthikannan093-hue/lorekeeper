# AWS Agent Toolkit (`aws-amplify` Skill) Proof

LoreKeeper was architected, migrated, and deployed using the **AWS Amplify Gen 3 CLI** and the **`aws-amplify` Agent Skill**.

## 1. Native Amplify Gen 3 Manifest (`amplify.jsonc`)

```jsonc
{
  "$schema": "https://cdn.amplifygen3.aws.dev/schema/amplify-config-v1.json",
  "project": { "name": "lorekeeper" },
  "auth": { "enabled": true, "providers": { "email": { "enabled": true } } },
  "database": { "enabled": true, "migrationsDir": "migrations" }
}
```

## 2. How Amplify Gen 3 Managed Better Auth Maps to PostgreSQL `auth.uid()`

1. Creators sign in through Amplify Gen 3 Managed Better Auth (`@aws-amplifygen3/auth-js`).
2. Every browser request via `@aws-amplifygen3/backend-client-js` attaches the Better Auth JWT to PostgREST.
3. PostgREST verifies the JWT and populates `request.jwt.claims` inside PostgreSQL 17, which `auth.uid()` reads on every Row-Level Security policy (`owner_id = (select auth.uid())`).
4. Anonymous visitors on `/world/[slug]` execute under the `anon` role (`auth.uid() IS NULL`), so PostgreSQL RLS physically blocks unpublished drafts and private continuity checks at the database layer.

## 3. SQL Migrations Managed via `aws amplifygen3`

| # | Migration File | Purpose |
| :--- | :--- | :--- |
| 1 | `20261212162108_create_lorekeeper_core_schema.sql` | Core relational schema + initial `check_deterministic_canon` RPC |
| 2 | `20261212162115_add_lorekeeper_rls_policies_and_grants.sql` | Per-table RLS policies & least-privilege grants |
| 3 | `20261212162119_seed_shattered_reach_demo_world.sql` | Seeded *The Shattered Reach* baseline canon |
| 4 | `20261212181242_tighten_child_table_rls_world_published.sql` | Prevents child rows leaking if parent world is unpublished |
| 5 | `20261221120000_demo_isolation_and_founded_year.sql` | Per-visitor `demo_session_id` isolation + `CANON-004` (`founded_year`) |
| 6 | `20261221140000_vows_and_exceptions.sql` | Sworn vows (`CANON-005`), `event_tags`, and Intentional Exceptions |
| 7 | `20261221160000_clean_legacy_drafts_and_custom_rules.sql` | Cleans legacy unscoped demo drafts + adds `public.canon_rules` (`CANON-CUSTOM`) |

## 4. Redacted Production Deployment Transcript (2026-12-21, `ap-southeast-2`)

```text
$ aws amplifygen3 migration list --env production
Applied migrations (4):
  20261212162108_create_lorekeeper_core_schema
  20261212162115_add_lorekeeper_rls_policies_and_grants
  20261212162119_seed_shattered_reach_demo_world
  20261212181242_tighten_child_table_rls_world_published
Pending migrations (2):
  20261221120000_demo_isolation_and_founded_year
  20261221140000_vows_and_exceptions

$ aws amplifygen3 deploy --env production
[amplifygen3] Deploying lorekeeper to production (region: ap-southeast-2)...
[amplifygen3] Applying 2 pending PostgreSQL 17 migrations...
  ✓ 20261221120000_demo_isolation_and_founded_year
  ✓ 20261221140000_vows_and_exceptions
[amplifygen3] Migrations applied in 22s.
[amplifygen3] Deployment 2aox8m11di succeeded in 50s.
[amplifygen3] Live URL: https://lorekeeper-un9njv.amplify.app
```

## 5. Verification Commands

```bash
npm run test     # Zod schema, rule IDs (CANON-001..005 + CANON-CUSTOM), deduplication, circuit breaker
npm run lint     # ESLint (0 warnings)
npm run build    # Next.js 16 production build
npm run smoke    # Automated 2-cycle live /demo integrity test
```
