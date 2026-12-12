export const DEMO_WORLD_ID = "10000000-0000-4000-8000-000000000001";
export const DEMO_WORLD_SLUG = "shattered-reach";
export const DEMO_OWNER_ID = "demo-system-archivist";

export const SEEDED_DEMO_EVENT_IDS = [
  "60000000-0000-4000-8000-000000000001",
  "60000000-0000-4000-8000-000000000002",
  "60000000-0000-4000-8000-000000000003",
  "60000000-0000-4000-8000-000000000004",
  "60000000-0000-4000-8000-000000000005",
  "60000000-0000-4000-8000-000000000006",
] as const;

export interface DemoContradictionScenario {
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
  DemoContradictionScenario["key"],
  DemoContradictionScenario
> = {
  ashfield_paradox: {
    key: "ashfield_paradox",
    label: "Battle of Ashfield (Year 405)",
    description:
      "Drafts Lord Varyn Solis (died Year 402) commanding forces alongside sworn pacifist Elder Mira ordering an artillery strike.",
    expectedLayers:
      "Triggers BOTH PostgreSQL SQL lifespan check (Varyn died 402) AND Bedrock narrative oath check (Elder Mira's Bloodless Oath).",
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
      "Triggers BOTH PostgreSQL SQL destroyed-location check (Khazara razed 402) AND Bedrock relationship conflict check.",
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
