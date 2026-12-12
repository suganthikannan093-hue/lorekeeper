# LoreKeeper — <3-Minute Hackathon Demo Video Script

**Target Length:** 2 minutes 35 seconds (strictly under the 3-minute limit)  
**Resolution:** 1920x1080 (browser zoom 100% or 110% for crisp readability)  
**Prep Before Recording:**
1. Open 3 tabs side by side:
   - Tab 1: Live App Landing Page (`/`)
   - Tab 2: Live Demo Playground (`/demo`) — click **Reset Demo** first so it starts clean (6 canon events, 0 findings)
   - Tab 3: Public SSR Wiki (`/world/shattered-reach`)
2. Keep a terminal window ready (optional 10-second cameo) showing `aws amplifygen3 deployment list` or the PostgreSQL RLS proof.

---

## Shot-by-Shot Script

### [0:00 – 0:25] The Hook & Why Amplify Gen 3
**On Screen:** Tab 1 (`/` — LoreKeeper Landing Page). Hover over the **Hybrid Canon Linter** architecture callout, then click **Launch Live Demo (No Login)**.

**Narration:**
> "Every novelist, dungeon master, and indie game writer hits the same wall: flat notes apps can't protect continuity. A character who died in Year 402 shows up in Chapter 12. A banquet happens inside a city that burned down three years earlier.
>
> Meet **LoreKeeper**—a relational Worldbuilding CRM and Hybrid AI Canon Linter built on **AWS Amplify Gen 3** for the `#personal-expression` category. Instead of a generic chatbot, LoreKeeper combines **PostgreSQL 17** relational tables, **Row-Level Security**, and **Amazon Bedrock Tool Calling** into a real-time continuity compiler."

---

### [0:25 – 0:55] Exploring *The Shattered Reach* (Relational Graph + Timeline)
**On Screen:** Tab 2 (`/demo`). Briefly show:
1. The **Timeline** tab (6 clean canon events across Years 395–404).
2. Click the **Relationship Graph** tab — hover/click **Lord Varyn Solis** (died Year 402) and **Elder Mira Oakhaven** (sworn pacifist, Bloodless Oath).

**Narration:**
> "You don't even need to create an account to test it. `/demo` drops you straight into *The Shattered Reach*—stored across 8 normalized PostgreSQL 17 tables: worlds, factions, locations, characters, typed relationships, events, participants, and canon checks.
>
> Notice two key canon facts in our graph: **Lord Varyn Solis** died at the Fall of Khazara in Year 402, and **Elder Mira Oakhaven** is bound by a strict Bloodless Oath."

---

### [0:55 – 1:25] Step 1: Inject a Private Contradiction & Prove RLS Isolation
**On Screen:**
1. Click **1. Inject Contradiction** (*Battle of Ashfield — Year 405*). Point out the new `Draft` badge on the timeline (`is_published = false`).
2. Switch to Tab 3 (`/world/shattered-reach`) and hit **Refresh** (`Cmd+R`). Scroll quickly through the public timeline to show **"Draft: The Battle of Ashfield"** is completely absent!

**Narration:**
> "Watch what happens when I click **Inject Contradiction**. It inserts a private draft—*The Battle of Ashfield* in Year 405—where the late Lord Varyn leads a vanguard and pacifist Elder Mira directs siege cannons.
>
> Now watch our PostgreSQL **Row-Level Security** in action. If I refresh the public server-rendered reader wiki at `/world/shattered-reach`, that unpublished draft doesn't exist anywhere on the page—enforced directly at the database layer via Postgres RLS policies, while anonymous writes are rejected outright."

---

### [1:25 – 2:00] Step 2: Run the Hybrid Canon Linter (SQL RPC + Bedrock Tool Calling)
**On Screen:** Switch back to Tab 2 (`/demo`). Click **2. Run Hybrid Canon Check**. Highlight the **Hybrid Telemetry Strip** (Layer 1 SQL ms vs Layer 2 Bedrock ms) and the two findings cards side by side.

**Narration:**
> "Now let's click **Run Hybrid Canon Check**. Under the hood, LoreKeeper runs a two-layer pipeline:
>
> **Layer 1** is a deterministic **PostgreSQL 17 SQL RPC**—zero AI cost, running in milliseconds. It immediately flags the hard math bug: *Lord Varyn Solis appears in Year 405 after his recorded death in Year 402*.
>
> **Layer 2** invokes **Amazon Bedrock's Converse API** with strict **Tool Calling** (`toolConfig`) and Zod validation—no brittle prompt parsing—and catches the subtle narrative contradiction: *Elder Mira directing siege artillery violates her Bloodless Oath*."

---

### [2:00 – 2:25] Step 3: 1-Click Relational Fix & Clean Re-Check
**On Screen:**
1. Click the **1-Click Fix** button on Lord Varyn's finding (*Move "Draft: The Battle of Ashfield" to Year 401*) and resolve/dismiss the narrative finding.
2. Click **Run Hybrid Canon Check** again — show the green **Canon Verified: 0 Contradictions** state!

**Narration:**
> "Every finding ships with a structured 1-click fix. Clicking **Move to Year 401** updates the event directly in PostgreSQL. Re-running the Hybrid Canon Check confirms the timeline is clean—zero contradictions."

---

### [2:25 – 2:40] Wrap-Up: Creator Studio, Amplify Gen 3 & Free-Tier Sustainability
**On Screen:** Quickly show `/dashboard` (Better Auth sign-in/up for private creator studios) and the architecture badge/footer.

**Narration:**
> "Creators can also sign in via Amplify Gen 3's **Managed Better Auth** at `/dashboard` to draft private worlds and publish verified canon wikis—all running on Amplify Basic for **under \$1 a month**, built with the official **AWS Agent Toolkit `aws-amplify` skill**.
>
> Try **LoreKeeper** live right now—link in the description. Thanks for watching!"
