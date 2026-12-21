# LoreKeeper — Demo Video Script (Target: 2:30 · Hard Cap <3:00)

- **Live URL:** https://lorekeeper-un9njv.amplify.app/demo
- **Public SSR Wiki:** https://lorekeeper-un9njv.amplify.app/world/shattered-reach
- **GitHub Repo:** https://github.com/suganthikannan093-hue/lorekeeper
- **Category:** `#personal-expression` (AWS Amplify Your Ideas)

---

## 0:00 – 0:15 · Problem Hook (15s)
**Visual:** Open directly on https://lorekeeper-un9njv.amplify.app/demo showing *The Shattered Reach* timeline.
**Voiceover:**
> "Lord Varyn died holding the bridge at Khazara in Year 402—and Elder Mira swore the Bloodless Oath forbidding artillery. So why are they leading an artillery siege together in Year 405? Notes apps store text, not canon rules, and AI story generators make continuity worse. LoreKeeper never writes a word for you—it's a continuity compiler and spoiler-safe wiki built on AWS Amplify Gen 3."

---

## 0:15 – 1:05 · Live `/demo` — Unscripted Check, Fix & Intentional Exception (50s)
**Visual:**
1. Click **Inject #1: Ashfield Paradox** (note the isolated per-visitor sandbox).
2. Click **Check Canon** (never "Run AI").
3. Zoom in on the two instant PostgreSQL 17 diagnostic cards:
   - `CANON-001` (Posthumous Participation: Varyn died 402 vs Draft Year 405)
   - `CANON-005` (Sworn-Vow Conflict: Elder Mira's `vow_forbids = "artillery"` vs Draft tag `artillery`)
   Point out side-by-side **Established Canon Record** vs **Conflicting Draft Record** and `0 LLM tokens`.
4. Use the **Live Sandbox Editor** inline: change Year from `405` to `100` and click **Save & Check Canon** to prove PostgreSQL 17 computes live `CANON-004` (Unbuilt Location) on arbitrary judge input.
5. Change Year back to `405`, apply **1-Click Fix** on Elder Mira's vow clash (removes `artillery` tag), and click **Intentional Exception → Ghost / Resurrection** on Lord Varyn with note *"Spectral apparition haunting Ashfield"*. Show the clean counter: **`0 unresolved errors · 1 intentional exception`**.

**Voiceover:**
> "Watch this live—no login required. I inject a private draft and click Check Canon. In milliseconds and zero LLM tokens, PostgreSQL 17 flags both a dead commander—CANON-001—and a broken Bloodless Oath—CANON-005—showing the exact conflicting records side by side. To prove this isn't scripted, I'll type Year 100 directly in the Live Sandbox Editor and hit Save & Check Canon—PostgreSQL immediately catches an unbuilt location. Better yet, fiction writers break rules on purpose: I can fix Mira's artillery tag in one click, and mark Lord Varyn as an Intentional Exception—a ghost—so LoreKeeper honors my creative intent."

---

## 1:05 – 1:40 · RLS Spoiler Shield & Public SSR Wiki (35s)
**Visual:**
1. Point to the **Author Draft View vs. Public Reader Wiki (Live Anon RLS)** split preview inside `/demo` showing `6 Published Events` returned to `anon` while the private draft stays hidden.
2. Click **Open Wiki** to navigate to https://lorekeeper-un9njv.amplify.app/world/shattered-reach.
3. Highlight the **Timeline & Vow Checked** badge and **PostgreSQL RLS: Published Canon Only** banner, scrolling briefly past the clean timeline and relationship graph.

**Voiceover:**
> "While I'm drafting spoilers in my sandbox, look at the live PostgreSQL Row-Level Security preview: the anonymous reader role sees only the 6 published events. Opening the public SSR wiki at `/world/shattered-reach` proves unpublished plot twists never leave the database, while readers see a clean, Timeline & Vow Checked encyclopedia."

---

## 1:40 – 2:10 · Amplify Gen 3 Architecture & Honest Layer 2 Status (30s)
**Visual:**
1. Open the collapsible **Inspect Nova Converse Tool Schema & Live SQL Output** drawer in `/demo`.
2. Briefly flash `migrations/20261221140000_vows_and_exceptions.sql` and `npm test` passing 8/8 Zod contract tests in the terminal.

**Voiceover:**
> "Under the hood, this is pure AWS Amplify Gen 3: Next.js SSR, Managed Better Auth mapping JWT claims into PostgreSQL `auth.uid()`, and a 5-rule `SECURITY INVOKER` PostgreSQL 17 RPC. For subtler freeform prose clashes, we implemented an optional Amazon Nova Converse pass with Zod-validated tool calling and a server-side circuit breaker—*(if Nova is live: running live right here / if still account-gated: verified in our unit test suite while account Bedrock access clears, with zero faked AI output in the UI)*."

---

## 2:10 – 2:30 · `aws-amplify` Skill Proof, Running Cost & Links (20s)
**Visual:**
1. Flash `amplify.jsonc`, `docs/AMPLIFY_SKILL_PROOF.md`, and the running cost table ($0 marginal LLM tokens for Layer 1, Amplify Basic tier hosting).
2. Closing card with:
   - Live Demo: `https://lorekeeper-un9njv.amplify.app/demo`
   - GitHub: `https://github.com/suganthikannan093-hue/lorekeeper`

**Voiceover:**
> "Built end-to-end with the AWS Agent Toolkit `aws-amplify` skill, LoreKeeper runs on Amplify Basic tier with zero marginal LLM token cost for deterministic canon checks. Try the live sandbox at `lorekeeper-un9njv.amplify.app/demo` and explore the code on GitHub."
