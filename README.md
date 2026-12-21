# LoreKeeper — A Continuity Compiler & Spoiler-Safe Wiki for Fiction Writers

**Your commander died in Chapter 4. Why is she leading an artillery siege in Chapter 19?**

LoreKeeper is a continuity compiler and spoiler-safe wiki for authors of long-running fiction series, web serials, and tabletop campaigns—built natively on **AWS Amplify Gen 3** (Serverless PostgreSQL 17, PostgREST Data API, Row-Level Security, Managed Better Auth, and Amazon Bedrock Converse). LoreKeeper never writes a word of prose for you; it verifies the universe you imagined, explains exactly which canon records conflict, and lets you apply 1-click relational repairs—or record **Intentional Exceptions** (ghosts, flashbacks, deliberate oath breaks)—before publishing a spoiler-free reader wiki.

- **Try Live Demo (No Login):** https://lorekeeper-un9njv.amplify.app/demo
- **Explore Public SSR Wiki:** https://lorekeeper-un9njv.amplify.app/world/shattered-reach
- **Creator Studio:** https://lorekeeper-un9njv.amplify.app
- **Source Repository:** https://github.com/suganthikannan093-hue/lorekeeper
- **Demo Video (<3 min):** *(Recording in progress — script in [`docs/DEMO_VIDEO_SCRIPT.md`](docs/DEMO_VIDEO_SCRIPT.md))*

---

## Production Architecture & Live Status (AWS Amplify Gen 3)

LoreKeeper separates provable relational canon rules from subjective prose interpretation:

| Layer | Amplify Gen 3 / AWS Primitive | Responsibility | Production Status |
| :--- | :--- | :--- | :--- |
| **Layer 1: Deterministic Canon Compiler** | Serverless PostgreSQL 17 `SECURITY INVOKER` RPC + PostgREST | 5 live SQL rules (`CANON-001`..`CANON-005`): posthumous & pre-birth appearances, destroyed & unbuilt locations, and **Sworn Vows** (`vow_forbids` vs `event_tags`) + 1-click repairs & Intentional Exceptions | **LIVE ($0 LLM tokens)** |
| **Live Inline Sandbox & Prose Parser** | Next.js App Router + Session-Isolated PostgreSQL 17 | Per-visitor `demo_session_id` isolation, inline Year/Location/Tag sandbox editor, and $0 deterministic `@Character` / `#Location` prose extractor fallback | **LIVE** |
| **Access & Publishing Shield** | Managed Better Auth + PostgreSQL Row-Level Security | Private Studio drafts (`is_published = false`) vs. spoiler-free public SSR reader wiki (`is_published = true`) | **LIVE** |
| **Layer 2: Deep Prose Review (Optional)** | Amazon Bedrock Converse (`global.amazon.nova-2-lite-v1:0` + Zod tools) | Freeform narrative hypocrisy & rivalry checks (`report_canon_contradictions`) with server-side circuit breaker & Zod unit tests | **Implemented & unit-tested; AWS account Bedrock access currently restricted** |

---

## Why Amplify Gen 3 (and How `auth.uid()` Works Here)

LoreKeeper is built natively on **AWS Amplify Gen 3** (`amplify.jsonc` + `@aws-amplifygen3/*` SDKs), not Amplify Gen 2 and not a Supabase port:
- **PostgreSQL 17 + PostgREST Identity Mapping:** Amplify Gen 3's Managed Better Auth issues signed JWTs that the PostgREST Data API validates per request, binding the verified user claim into PostgreSQL's `auth.uid()` session helper. Every table enforces `owner_id = auth.uid()` for writes and `is_published = true` for anonymous (`anon`) wiki reads directly inside PostgreSQL 17 Row-Level Security—so private drafts and continuity warnings can never leak to `/world/shattered-reach`.
- **`SECURITY INVOKER` SQL Compiler:** `public.check_deterministic_canon(p_world_id, p_demo_session_id)` executes with `security invoker` and `set search_path = ''`, meaning RLS policies apply automatically to every lint run.

---

## Deterministic Rules (`CANON-001` – `CANON-005`)

| Rule ID | Check | PostgreSQL 17 Condition | Default 1-Click Fix / Author Override |
| :--- | :--- | :--- | :--- |
| `CANON-001` | Posthumous Participation | `e.year > c.death_year` (non-flashback) | Move event to `death_year - 1` · Flashback · Intentional Exception (Ghost) |
| `CANON-002` | Pre-Birth Participation | `e.year < c.birth_year` | Move event to `birth_year + 18` · Intentional Exception |
| `CANON-003` | Destroyed Location | `e.year > l.destroyed_year` (non-flashback) | Move event to `destroyed_year - 1` · Flashback · Intentional Exception |
| `CANON-004` | Unbuilt Location | `e.year < l.founded_year` (non-flashback) | Move event to `founded_year` · Flashback · Intentional Exception |
| `CANON-005` | Sworn-Vow Conflict | `c.vow_forbids` matches `e.event_tags` (case-insensitive) | Remove forbidden tag · Flashback · Intentional Exception (Deliberate Oath Break) |

---

## Built with AWS Agent Toolkit (`aws-amplify` Skill)

LoreKeeper was scaffolded, migrated, and deployed using the **AWS Agent Toolkit `aws-amplify` skill**. Full manifest, migration timeline, and architecture proof are documented in [`docs/AMPLIFY_SKILL_PROOF.md`](docs/AMPLIFY_SKILL_PROOF.md) and our build story in [`docs/BUILDER_CENTER_ARTICLE.md`](docs/BUILDER_CENTER_ARTICLE.md).

---

## Local Development, Migrations & Tests

```bash
npm ci
npm test          # Runs Zod Bedrock Converse contract + rule ID + circuit breaker unit tests
npm run lint      # ESLint (0 errors, 0 warnings)
npm run build     # Production Next.js build
```

### Database Migrations (PostgreSQL 17 / Amplify Gen 3)

Apply migrations in chronological order via Amplify Gen 3:

```bash
aws amplifygen3 local migration apply
```

1. `migrations/20261212162108_create_lorekeeper_core_schema.sql` — Core tables + initial SQL RPC
2. `migrations/20261212162115_add_lorekeeper_rls_policies_and_grants.sql` — Row-Level Security policies & grants
3. `migrations/20261212162119_seed_shattered_reach_demo_world.sql` — *The Shattered Reach* demo world seed
4. `migrations/20261212181242_tighten_child_table_rls_world_published.sql` — Strict child-table RLS enforcement
5. `migrations/20261221120000_demo_isolation_and_founded_year.sql` — `demo_session_id` isolation + `locations.founded_year` (`CANON-004`)
6. `migrations/20261221140000_vows_and_exceptions.sql` — `characters.vow_forbids`, `events.event_tags`, `canon_checks` exceptions, and `CANON-005` (`sworn_vow_conflict`)

### Environment Variables

- `BEDROCK_ENABLED`: Set to `false` to skip Bedrock calls immediately (the server also includes an automatic 10-minute circuit breaker on AWS account `NOT_AUTHORIZED` / `Operation not allowed` responses so `/demo` stays instant).
- `BEDROCK_MODEL_ID`: Defaults to `global.amazon.nova-2-lite-v1:0`.
- `BEDROCK_REGION`: Defaults to `AWS_REGION` or `us-east-1`.

---

## License

MIT — see [`LICENSE`](LICENSE).
