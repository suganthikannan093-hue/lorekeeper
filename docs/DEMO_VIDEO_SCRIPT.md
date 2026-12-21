# LoreKeeper — Demo Video Script (Target: 2:30 · Hard Cap < 3:00)

**Delivery note:** Record with your voice (and optional picture-in-picture webcam) walking through the live browser at https://lorekeeper-un9njv.amplify.app/demo. Keep the screen on the live product—no long terminal footage.

---

## 0:00 – 0:15 · The Dead Commander Problem (15s)
**On screen:** `/` landing page → click **Try Live Demo (No Sign-Up)** to land on `/demo`.
**Narration:**
> "Lord Varyn died in Year 402, and Elder Mira swore never to use artillery. So why does my Year 405 draft have Varyn leading an artillery siege directed by Mira? Notes apps remember your world, but they don't catch contradictions—and AI story generators make continuity worse. LoreKeeper is a continuity compiler and spoiler-safe wiki on AWS Amplify Gen 3."

## 0:15 – 1:05 · Paste Prose, Compile Canon, Fix & Intentional Exception (50s)
**On screen:**
1. Point to the **Paste a Chapter Draft** box at the top of `/demo`, prefilled with: *"In Year 405, Lord Varyn Solis leads the artillery siege of Ashfield while Elder Mira directs the cannons."*
2. Show the **Live Highlighted Prose Spans** underneath (Year 405, Lord Varyn Solis, Elder Mira, Ashfield Basin, `#artillery`, `#siege`).
3. Click **Compile Prose & Check Canon**.
4. Point to the two instant PostgreSQL 17 diagnostics (~35 ms, $0 tokens):
   - `CANON-001`: Lord Varyn Solis appears 3 years after his death in Year 402.
   - `CANON-005`: Elder Mira violates the Bloodless Oath (`vow_forbids = 'artillery'`).
5. Click **1-Click Fix** on Mira's finding (removes `artillery` tag; canon recompiles automatically).
6. Click **Intentional Exception → Ghost / Resurrection** on Varyn's finding with note *"Spectral apparition haunting Ashfield"*. Show **`0 unresolved errors · 1 intentional exception`**.
**Narration:**
> "No sign-up needed. I paste my draft paragraph—LoreKeeper highlights the year, characters, location, and action tags live before saving. One click compiles it in PostgreSQL 17 in about 35 milliseconds for zero LLM tokens, flagging both Varyn's posthumous appearance and Mira's broken oath side by side. I fix Mira's artillery tag in one click—canon recompiles automatically—and mark Varyn as an Intentional Exception: a ghost. Real fiction breaks rules on purpose, and LoreKeeper honors that."

## 1:05 – 1:35 · Public Wiki Spoiler Shield (30s)
**On screen:**
1. Show the **Live RLS Spoiler Shield Split Preview** (Author view shows the private Year 405 draft; Public Reader view shows only the 6 published canon events).
2. Open `/world/shattered-reach` in a new tab to show the clean SSR reader wiki with zero spoilers and the **Timeline & Vow Checked** badge.
**Narration:**
> "When I share my world with readers, PostgreSQL Row-Level Security acts as a spoiler shield. In the split preview, my private Year 405 draft is visible to me, while the public reader wiki at `/world/shattered-reach` queries under the `anon` role—so unpublished plot twists never leave the database."

## 1:35 – 2:05 · Author-Defined Custom Canon Rule (30s)
**On screen:**
1. Back on `/demo`, scroll to **Author-Defined Canon Rules (`CANON-CUSTOM`)**.
2. Click **1-Click Rule: "Elder Mira cannot enter Ashfield"** (saves to `public.canon_rules` and automatically runs Check Canon).
3. Show the new **`CANON-CUSTOM`** diagnostic flagging Elder Mira's presence at Ashfield Basin in real time.
**Narration:**
> "Five built-in SQL rules are great, but every fictional world has its own laws. In one click, I add a custom rule—'Elder Mira cannot enter Ashfield Basin'—stored relationally in PostgreSQL. LoreKeeper immediately compiles a new `CANON-CUSTOM` diagnostic against my draft."

## 2:05 – 2:25 · Amplify Gen 3 Architecture & Cost (20s)
**On screen:** Open the collapsible **Inspect Nova Converse Tool Schema & Live SQL Output** drawer briefly, then show the `/` architecture card.
**Narration:**
> "Everything runs on AWS Amplify Gen 3 in `ap-southeast-2`: PostgreSQL 17 RPCs, PostgREST Row-Level Security, Managed Better Auth, and Next.js SSR—at zero dollars observed on Amplify's basic tier and zero LLM tokens per check. An optional Amazon Nova Converse pass is built and Zod-validated in the repo, cleanly skipped while account Bedrock access is restricted."

## 2:25 – 2:35 · Live Demo & GitHub URLs (10s)
**On screen:** Show `https://lorekeeper-un9njv.amplify.app/demo` and `https://github.com/suganthikannan093-hue/lorekeeper`.
**Narration:**
> "Other tools remember your world; LoreKeeper checks whether it still makes sense. Try the live sandbox or inspect the source on GitHub. Thanks for watching."
