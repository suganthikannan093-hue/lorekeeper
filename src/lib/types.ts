export interface World {
  id: string;
  owner_id: string;
  slug: string;
  name: string;
  tagline: string;
  summary: string;
  era_label: string;
  is_published: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Faction {
  id: string;
  world_id: string;
  owner_id: string;
  name: string;
  motto: string;
  alignment: string;
  color: string;
  founded_year: number | null;
  dissolved_year: number | null;
  description: string;
  is_published: boolean;
  created_at: string;
}

export interface Location {
  id: string;
  world_id: string;
  owner_id: string;
  controlling_faction_id: string | null;
  name: string;
  region: string;
  status: string;
  founded_year?: number | null;
  destroyed_year: number | null;
  description: string;
  is_published: boolean;
  created_at: string;
}

export interface Character {
  id: string;
  world_id: string;
  owner_id: string;
  faction_id: string | null;
  name: string;
  title: string;
  status: string;
  birth_year: number | null;
  death_year: number | null;
  traits: string;
  bio: string;
  vow_forbids?: string | null;
  vow_description?: string | null;
  is_published: boolean;
  created_at: string;
}

export interface LoreEvent {
  id: string;
  world_id: string;
  owner_id: string;
  location_id: string | null;
  title: string;
  year: number;
  category: string;
  summary: string;
  event_tags?: string[];
  is_flashback: boolean;
  is_published: boolean;
  demo_session_id?: string | null;
  created_at: string;
}

export interface EventParticipant {
  id: string;
  world_id: string;
  owner_id: string;
  event_id: string;
  character_id: string;
  role: string;
  created_at: string;
}

export interface CharacterRelationship {
  id: string;
  world_id: string;
  owner_id: string;
  source_character_id: string;
  target_character_id: string;
  relation_type: string;
  notes: string;
  is_published: boolean;
  created_at: string;
}

export type CanonCheckSource = "sql_deterministic" | "bedrock_llm";
export type CanonCheckSeverity = "critical" | "warning" | "info";
export type CanonCheckStatus = "open" | "resolved" | "dismissed" | "exception";
export type ExceptionReason =
  | "ghost_resurrection"
  | "flashback_framing"
  | "deliberate_oath_break"
  | "unreliable_narrator";

export interface SuggestedFixPayload {
  event_id?: string;
  new_year?: number;
  is_flashback?: boolean;
  alt_mark_flashback?: boolean;
  remove_character_id?: string;
  remove_tag?: string;
  note?: string;
  exception_reason?: ExceptionReason;
  exception_note?: string;
}

export interface CanonCheck {
  id: string;
  world_id: string;
  owner_id: string;
  event_id: string | null;
  character_id: string | null;
  source: CanonCheckSource;
  severity: CanonCheckSeverity;
  contradiction_type: string;
  title: string;
  explanation: string;
  evidence: string;
  suggested_fix_action: string;
  suggested_fix_label: string;
  suggested_fix_payload: SuggestedFixPayload;
  status: CanonCheckStatus;
  exception_reason?: ExceptionReason | string | null;
  exception_note?: string | null;
  model_id: string;
  demo_session_id?: string | null;
  created_at: string;
  resolved_at: string | null;
}

export type CanonRuleType =
  | "character_forbids_location"
  | "character_forbids_tag"
  | "location_forbids_tag";

export interface CanonRule {
  id: string;
  world_id: string;
  owner_id: string;
  demo_session_id?: string | null;
  name: string;
  rule_type: CanonRuleType;
  subject_character_id: string | null;
  target_location_id: string | null;
  forbidden_tag: string | null;
  is_active: boolean;
  created_at: string;
}

export interface WorldBundle {
  world: World;
  factions: Faction[];
  locations: Location[];
  characters: Character[];
  events: LoreEvent[];
  participants: EventParticipant[];
  relationships: CharacterRelationship[];
  canonChecks: CanonCheck[];
  canonRules: CanonRule[];
}

export interface BedrockToolContract {
  toolName: string;
  requiredFields: string[];
  contradictionTypes: string[];
  zodValidated: boolean;
  region: string;
  modelId: string;
}

export interface SqlFindingSummary {
  ruleId: string;
  event_id: string | null;
  character_id: string | null;
  contradiction_type: string;
  severity: CanonCheckSeverity;
  title: string;
  evidence: string;
  suggested_fix_action: string;
}

export type BedrockRunStatus =
  | "ok"
  | "skipped_unconfigured"
  | "circuit_open"
  | "fallback_error";

export interface CanonLinterRunResult {
  worldId: string;
  findings: CanonCheck[];
  sqlCount: number;
  bedrockCount: number;
  bedrockStatus: BedrockRunStatus;
  bedrockMessage?: string;
  modelUsed: string;
  sqlLatencyMs: number;
  bedrockLatencyMs: number;
  durationMs: number;
  bedrockToolContract: BedrockToolContract;
  sqlFindingsRaw: SqlFindingSummary[];
}
