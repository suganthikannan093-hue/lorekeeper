# LoreKeeper — Demo Video Script (< 2 min 30 sec)

**Target Length:** 2:20 (strictly under the 3-minute hackathon limit)  
**Category:** `#personal-expression`  
**Live Demo URL:** https://lorekeeper-un9njv.amplify.app/demo  
**Public Wiki URL:** https://lorekeeper-un9njv.amplify.app/world/shattered-reach  
**GitHub Repository:** https://github.com/suganthikannan093-hue/lorekeeper

---

### [0:00 – 0:25] The Creator Problem (Hook)
**On Screen:** Open https://lorekeeper-un9njv.amplify.app briefly, then jump straight into https://lorekeeper-un9njv.amplify.app/demo.

**Narration:**
> "Every novelist and tabletop Game Master hits the same wall: your world grows past a hundred notes, and suddenly a commander who died in Chapter 4 leads an army in Chapter 12—or you accidentally spoil next week's plot twist on your shared campaign wiki.
>
> **LoreKeeper** isn't another AI chatbot. It's a **continuity compiler and spoiler-proof wiki** built natively on **AWS Amplify Gen 3**—serverless PostgreSQL 17, Row-Level Security, Managed Better Auth, and Amazon Nova tool calling."

---

### [0:25 – 0:55] Step 1: Inject a Contradiction + Live RLS Spoiler Shield
**On Screen:**
1. On `/demo`, click **Inject #1: Ashfield Paradox** (creates *Draft: The Battle of Ashfield, Year 405* with `is_published = false`).
2. Point directly at the **Author Draft View vs. Public Reader Wiki (Live Anon RLS)** split card right below the toolbar:
   - Author View shows `6 Published + 1 Private` (*Draft: The Battle of Ashfield*).
   - Public Reader Wiki shows `6 Published Events · 1 Private Spoiler Hidden by RLS`.
3. Click **Open Wiki** (`/world/shattered-reach`) for 3 seconds to confirm the draft is completely absent from the SSR public encyclopedia.

**Narration:**
> "Watch what happens when I inject a contradictory Chapter 12 draft into *The Shattered Reach*. Every visitor gets an isolated `demo_session_id`, so judges never overwrite each other.
>
> Right away, look at the **Author Draft vs. Public Reader Wiki** split preview: my private draft appears in my sandbox, while PostgreSQL's `anon` role—enforcing Row-Level Security at the database layer—returns only the 6 published events. Zero spoilers leak to readers."

---

### [0:55 – 1:40] Step 2: Run the SQL-First Hybrid Continuity Compiler
**On Screen:**
1. Notice the honest amber banner (**Unchecked Drafts Pending — Run Hybrid Canon Check**).
2. Click **Run Hybrid Canon Check**.
3. Highlight the **Real Per-Layer Telemetry Strip**:
   - `Layer 1 · Postgres 17 SQL ($0)` showing real `sqlLatencyMs`
   - `Layer 2 · Amazon Nova Tool Call` (`global.amazon.nova-2-lite-v1:0`, `report_canon_contradictions`) showing real `bedrockLatencyMs`
4. Show the Layer 1 finding card: *Lord Varyn Solis appears after recorded death (Year 405 vs. death Year 402)*—plus note the 4 deterministic SQL checks (posthumous, pre-birth, destroyed location, and unbuilt location via `locations.founded_year`).
5. *(If Bedrock is live in your account)* Highlight the Layer 2 Amazon Nova card: *Elder Mira violates the Bloodless Oath*.
   *(If Bedrock authorization is still pending)* Open the **Inspect Compiler Payload** drawer, point out the honest amber degraded badge, the real `report_canon_contradictions` Zod contract, and click **Preview Sample Nova Output (Simulated)** to show the exact narrative finding structure transparently.

**Narration:**
> "Now let's compile our canon. LoreKeeper runs a **SQL-first sequential pipeline**:
>
> **Layer 1** executes a `$0` `SECURITY INVOKER` PostgreSQL 17 SQL RPC first—catching four classes of hard timeline math: posthumous characters, pre-birth characters, destroyed ruins, and unbuilt locations. Here it flags Lord Varyn fighting three years after his death.
>
> **Layer 2** passes `already_detected_by_sql` to **Amazon Nova 2 Lite** via Bedrock Converse Tool Calling (`report_canon_contradictions`) with strict Zod validation to catch narrative hypocrisy like sworn pacifist Elder Mira ordering artillery—never wasting tokens repeating SQL math."

---

### [1:40 – 2:05] Step 3: 1-Click Relational Fix + Relationship Graph Clears
**On Screen:**
1. Click the **Relationship Graph** tab briefly to show the red conflict highlight on Varyn / Ashfield.
2. Switch back to **Canon Linter** and click **Move "Draft: The Battle of Ashfield" to Year 401** (1-click fix).
3. Click **Run Hybrid Canon Check** again to confirm **0 deterministic contradictions** and show the **Prose & Draft** tab where writers can paste raw story prose straight into PostgreSQL.

**Narration:**
> "Every finding ships with a 1-click relational fix. One click moves the battle to Year 401 in PostgreSQL, clears the conflict overlay on the Relationship Graph, and re-running the compiler confirms our timeline math is clean. Writers can also paste raw chapter prose directly into the Prose-to-PostgreSQL linter."

---

### [2:05 – 2:20] Wrap-Up: Creator Studio & <$1/Month on Amplify Gen 3
**On Screen:** Show `/dashboard` (Managed Better Auth) briefly, then end on a clean closing card with:
- Live Demo: `https://lorekeeper-un9njv.amplify.app/demo`
- GitHub: `https://github.com/suganthikannan093-hue/lorekeeper`

**Narration:**
> "Creators sign in with Amplify Gen 3's Managed Better Auth to build private worlds and publish spoiler-proof wikis—all running for **under a dollar a month** on Amplify Basic, built with the official **AWS Agent Toolkit `aws-amplify` skill**. Try LoreKeeper live at the link below."

---

### Video Description Copy-Paste
```
LoreKeeper — Continuity Compiler & Spoiler-Proof Wiki for Worldbuilders
Built on AWS Amplify Gen 3 (PostgreSQL 17 + RLS + Managed Better Auth) & Amazon Bedrock Converse (Amazon Nova 2 Lite).

• Live Demo (No Login): https://lorekeeper-un9njv.amplify.app/demo
• Public SSR Wiki: https://lorekeeper-un9njv.amplify.app/world/shattered-reach
• GitHub Repository: https://github.com/suganthikannan093-hue/lorekeeper
```
