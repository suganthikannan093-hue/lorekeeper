export const DEMO_WORLD_ID = "10000000-0000-4000-8000-000000000001";
export const DEMO_OWNER_ID = "demo-system-archivist";
export const DEMO_SESSION_HEADER = "x-demo-session-id";

export const SEEDED_DEMO_EVENT_IDS = [
  "60000000-0000-4000-8000-000000000001",
  "60000000-0000-4000-8000-000000000002",
  "60000000-0000-4000-8000-000000000003",
  "60000000-0000-4000-8000-000000000004",
  "60000000-0000-4000-8000-000000000005",
  "60000000-0000-4000-8000-000000000006",
] as const;

const SEEDED_EVENT_ID_SET = new Set<string>(SEEDED_DEMO_EVENT_IDS);

export function isSeededDemoEventId(eventId: string | null | undefined): boolean {
  return Boolean(eventId && SEEDED_EVENT_ID_SET.has(eventId));
}

const DEMO_SESSION_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

export function parseDemoSessionId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return DEMO_SESSION_REGEX.test(trimmed) ? trimmed : null;
}

export const SEEDED_DEMO_EVENTS = [
  {
    id: "60000000-0000-4000-8000-000000000001",
    world_id: DEMO_WORLD_ID,
    owner_id: DEMO_OWNER_ID,
    location_id: "30000000-0000-4000-8000-000000000004",
    title: "The Bloodless Oath of Thornhaven",
    year: 370,
    category: "Cultural",
    summary:
      "Elder Mira Oakhaven binds the Verdant Veil to perpetual pacifism, declaring Thornhaven Sanctuary a weapon-free refuge for all peoples.",
    is_flashback: false,
    is_published: true,
  },
  {
    id: "60000000-0000-4000-8000-000000000002",
    world_id: DEMO_WORLD_ID,
    owner_id: DEMO_OWNER_ID,
    location_id: "30000000-0000-4000-8000-000000000001",
    title: "Signing of the Ember Accord",
    year: 392,
    category: "Diplomatic",
    summary:
      "Archon Lyra Vance and Envoy Vexis Calder ratify a decade-long trade and border truce between the Sunspire Covenant and the Ironclad Directorate.",
    is_flashback: false,
    is_published: true,
  },
  {
    id: "60000000-0000-4000-8000-000000000003",
    world_id: DEMO_WORLD_ID,
    owner_id: DEMO_OWNER_ID,
    location_id: "30000000-0000-4000-8000-000000000003",
    title: "Assassination of Envoy Vexis Calder",
    year: 399,
    category: "Political",
    summary:
      "Vexis Calder is slain crossing Ashfield Basin while returning from Solis Gate. Both realms trade accusations, collapsing the Ember Accord.",
    is_flashback: false,
    is_published: true,
  },
  {
    id: "60000000-0000-4000-8000-000000000004",
    world_id: DEMO_WORLD_ID,
    owner_id: DEMO_OWNER_ID,
    location_id: "30000000-0000-4000-8000-000000000002",
    title: "The Siege of Khazara",
    year: 402,
    category: "Battle",
    summary:
      "General Kaelen Thorne's siege artillery reduces the Citadel of Khazara to volcanic glass. Lord Varyn Solis falls defending the inner bridge while Captain Sera Dain evacuates the garrison.",
    is_flashback: false,
    is_published: true,
  },
  {
    id: "60000000-0000-4000-8000-000000000005",
    world_id: DEMO_WORLD_ID,
    owner_id: DEMO_OWNER_ID,
    location_id: "30000000-0000-4000-8000-000000000004",
    title: "The Sanctuary Conclave",
    year: 403,
    category: "Diplomatic",
    summary:
      "Refugees from Khazara reach Thornhaven Sanctuary. Elder Mira brokers a secret intelligence channel with Archon Lyra Vance.",
    is_flashback: false,
    is_published: true,
  },
  {
    id: "60000000-0000-4000-8000-000000000006",
    world_id: DEMO_WORLD_ID,
    owner_id: DEMO_OWNER_ID,
    location_id: "30000000-0000-4000-8000-000000000005",
    title: "Commissioning of the Iron Barges",
    year: 404,
    category: "Industrial",
    summary:
      "Magister Orin Kess launches three armored rail-barges at Foundry Port Vael to supply General Thorne's forward camps near Ashfield Basin.",
    is_flashback: false,
    is_published: true,
  },
] as const;

export const SEEDED_DEMO_PARTICIPANTS = [
  { id: "70000000-0000-4000-8000-000000000001", world_id: DEMO_WORLD_ID, owner_id: DEMO_OWNER_ID, event_id: "60000000-0000-4000-8000-000000000001", character_id: "40000000-0000-4000-8000-000000000004", role: "Oathgiver" },
  { id: "70000000-0000-4000-8000-000000000002", world_id: DEMO_WORLD_ID, owner_id: DEMO_OWNER_ID, event_id: "60000000-0000-4000-8000-000000000002", character_id: "40000000-0000-4000-8000-000000000002", role: "Signatory" },
  { id: "70000000-0000-4000-8000-000000000003", world_id: DEMO_WORLD_ID, owner_id: DEMO_OWNER_ID, event_id: "60000000-0000-4000-8000-000000000002", character_id: "40000000-0000-4000-8000-000000000008", role: "Signatory" },
  { id: "70000000-0000-4000-8000-000000000004", world_id: DEMO_WORLD_ID, owner_id: DEMO_OWNER_ID, event_id: "60000000-0000-4000-8000-000000000003", character_id: "40000000-0000-4000-8000-000000000008", role: "Victim" },
  { id: "70000000-0000-4000-8000-000000000005", world_id: DEMO_WORLD_ID, owner_id: DEMO_OWNER_ID, event_id: "60000000-0000-4000-8000-000000000004", character_id: "40000000-0000-4000-8000-000000000001", role: "Defender (Fallen)" },
  { id: "70000000-0000-4000-8000-000000000006", world_id: DEMO_WORLD_ID, owner_id: DEMO_OWNER_ID, event_id: "60000000-0000-4000-8000-000000000004", character_id: "40000000-0000-4000-8000-000000000003", role: "Besieging Commander" },
  { id: "70000000-0000-4000-8000-000000000007", world_id: DEMO_WORLD_ID, owner_id: DEMO_OWNER_ID, event_id: "60000000-0000-4000-8000-000000000004", character_id: "40000000-0000-4000-8000-000000000006", role: "Evacuation Leader" },
  { id: "70000000-0000-4000-8000-000000000008", world_id: DEMO_WORLD_ID, owner_id: DEMO_OWNER_ID, event_id: "60000000-0000-4000-8000-000000000005", character_id: "40000000-0000-4000-8000-000000000004", role: "Host" },
  { id: "70000000-0000-4000-8000-000000000009", world_id: DEMO_WORLD_ID, owner_id: DEMO_OWNER_ID, event_id: "60000000-0000-4000-8000-000000000005", character_id: "40000000-0000-4000-8000-000000000002", role: "Envoy" },
  { id: "70000000-0000-4000-8000-000000000010", world_id: DEMO_WORLD_ID, owner_id: DEMO_OWNER_ID, event_id: "60000000-0000-4000-8000-000000000005", character_id: "40000000-0000-4000-8000-000000000007", role: "Chronicler" },
  { id: "70000000-0000-4000-8000-000000000011", world_id: DEMO_WORLD_ID, owner_id: DEMO_OWNER_ID, event_id: "60000000-0000-4000-8000-000000000006", character_id: "40000000-0000-4000-8000-000000000005", role: "Chief Architect" },
] as const;

export interface DemoScenarioDefinition {
  key: "ashfield_paradox" | "khazara_banquet";
  label: string;
  description: string;
  expectedLayers: string;
  event: {
    title: string;
    year: number;
    category: string;
    location_id: string;
    summary: string;
    is_flashback: boolean;
    is_published: boolean;
  };
  participants: Array<{
    character_id: string;
    role: string;
  }>;
}

export const DEMO_SCENARIOS: Record<
  DemoScenarioDefinition["key"],
  DemoScenarioDefinition
> = {
  ashfield_paradox: {
    key: "ashfield_paradox",
    label: "Battle of Ashfield (Year 405)",
    description:
      "Drafts a Chapter 12 battle where Lord Varyn Solis (died Year 402) leads the vanguard and sworn pacifist Elder Mira directs siege artillery.",
    expectedLayers:
      "Triggers BOTH PostgreSQL SQL posthumous check (Varyn died 402) AND Amazon Nova oath violation check (Elder Mira's Bloodless Oath).",
    event: {
      title: "Draft: The Battle of Ashfield",
      year: 405,
      category: "Battle",
      location_id: "30000000-0000-4000-8000-000000000003", // Ashfield Basin
      summary:
        "Lord Varyn Solis personally leads the Sunspire vanguard across Ashfield Basin in Year 405, while Elder Mira Oakhaven directs Verdant Veil siege cannons to shell the Directorate camp.",
      is_flashback: false,
      is_published: false,
    },
    participants: [
      {
        character_id: "40000000-0000-4000-8000-000000000001", // Lord Varyn Solis (died 402!)
        role: "Field Commander",
      },
      {
        character_id: "40000000-0000-4000-8000-000000000004", // Elder Mira Oakhaven (sworn pacifist!)
        role: "Artillery Director",
      },
      {
        character_id: "40000000-0000-4000-8000-000000000003", // General Kaelen Thorne
        role: "Opposing Commander",
      },
    ],
  },
  khazara_banquet: {
    key: "khazara_banquet",
    label: "Victory Banquet at Khazara (Year 406)",
    description:
      "Drafts a peace gala inside the Citadel of Khazara (razed in Year 402) with bitter enemies Kaelen Thorne and Sera Dain toasting as allies.",
    expectedLayers:
      "Triggers BOTH PostgreSQL SQL destroyed-location check (Khazara razed 402) AND Amazon Nova relationship conflict check.",
    event: {
      title: "Draft: Grand Banquet at Khazara",
      year: 406,
      category: "Diplomatic",
      location_id: "30000000-0000-4000-8000-000000000002", // Citadel of Khazara (destroyed 402!)
      summary:
        "General Kaelen Thorne hosts a lavish candlelit victory banquet inside the intact marble halls of the Citadel of Khazara, where Captain Sera Dain warmly celebrates his triumph.",
      is_flashback: false,
      is_published: false,
    },
    participants: [
      {
        character_id: "40000000-0000-4000-8000-000000000003", // General Kaelen Thorne
        role: "Banquet Host",
      },
      {
        character_id: "40000000-0000-4000-8000-000000000006", // Captain Sera Dain
        role: "Guest of Honor",
      },
    ],
  },
};

/**
 * Clearly labeled simulated Layer 2 output shown ONLY inside the collapsible
 * "Inspect Compiler Payload" drawer when a judge toggles
 * "Preview Sample Nova Output (Simulated — Live Bedrock Pending)".
 */
export const SAMPLE_NOVA_FINDING = {
  simulated: true,
  toolName: "report_canon_contradictions",
  modelId: "global.amazon.nova-2-lite-v1:0",
  finding: {
    severity: "warning" as const,
    contradiction_type: "oath_violation",
    title: "Elder Mira Oakhaven violates the Bloodless Oath",
    explanation:
      'Elder Mira Oakhaven bound the Verdant Veil to perpetual pacifism in "The Bloodless Oath of Thornhaven" (Year 370), yet "Draft: The Battle of Ashfield" (Year 405) casts her as Artillery Director shelling the Directorate camp.',
    evidence:
      "Event Year 370 (The Bloodless Oath of Thornhaven) + factions.alignment = 'Pacifist / Archival' vs Draft Event Year 405 (role = 'Artillery Director')",
    suggested_fix_action: "remove_participant",
    suggested_fix_label: "Remove Elder Mira from Artillery Director role",
  },
};
