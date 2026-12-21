import type {
  CanonCheck,
  CanonRule,
  Character,
  CharacterRelationship,
  EventParticipant,
  Faction,
  Location,
  LoreEvent,
  World,
  WorldBundle,
} from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyBackendClient = any;

export async function fetchWorldBundleById(
  client: AnyBackendClient,
  worldId: string,
  options?: { publishedOnly?: boolean; demoSessionId?: string | null }
): Promise<WorldBundle | null> {
  const publishedOnly = options?.publishedOnly ?? false;
  const demoSessionId = options?.demoSessionId ?? null;

  const worldQuery = client.from("worlds").select("*").eq("id", worldId);
  const { data: world, error: worldError } = await worldQuery.maybeSingle();

  if (worldError) {
    throw new Error(`Failed to fetch world: ${worldError.message}`);
  }
  if (!world) {
    return null;
  }

  let factionsQ = client
    .from("factions")
    .select("*")
    .eq("world_id", worldId)
    .order("name", { ascending: true });
  let locationsQ = client
    .from("locations")
    .select("*")
    .eq("world_id", worldId)
    .order("name", { ascending: true });
  let charactersQ = client
    .from("characters")
    .select("*")
    .eq("world_id", worldId)
    .order("name", { ascending: true });
  let eventsQ = client
    .from("events")
    .select("*")
    .eq("world_id", worldId)
    .order("year", { ascending: true })
    .order("created_at", { ascending: true });
  const participantsQ = client
    .from("event_participants")
    .select("*")
    .eq("world_id", worldId);
  let relationshipsQ = client
    .from("character_relationships")
    .select("*")
    .eq("world_id", worldId);

  if (publishedOnly) {
    factionsQ = factionsQ.eq("is_published", true);
    locationsQ = locationsQ.eq("is_published", true);
    charactersQ = charactersQ.eq("is_published", true);
    eventsQ = eventsQ.eq("is_published", true);
    relationshipsQ = relationshipsQ.eq("is_published", true);
  }

  const canonChecksPromise = publishedOnly
    ? Promise.resolve({ data: [], error: null })
    : client
        .from("canon_checks")
        .select("*")
        .eq("world_id", worldId)
        .order("created_at", { ascending: false });

  const canonRulesPromise = publishedOnly
    ? Promise.resolve({ data: [], error: null })
    : client
        .from("canon_rules")
        .select("*")
        .eq("world_id", worldId)
        .eq("is_active", true)
        .order("created_at", { ascending: true });

  const [
    factionsRes,
    locationsRes,
    charactersRes,
    eventsRes,
    participantsRes,
    relationshipsRes,
    canonChecksRes,
    canonRulesRes,
  ] = await Promise.all([
    factionsQ,
    locationsQ,
    charactersQ,
    eventsQ,
    participantsQ,
    relationshipsQ,
    canonChecksPromise,
    canonRulesPromise,
  ]);

  const errors = [
    factionsRes.error,
    locationsRes.error,
    charactersRes.error,
    eventsRes.error,
    participantsRes.error,
    relationshipsRes.error,
    canonChecksRes.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    throw new Error(`Failed to fetch world entities: ${errors[0].message}`);
  }

  // Gracefully degrade if canon_rules table hasn't been migrated yet
  let canonRules: CanonRule[] = canonRulesRes.error
    ? []
    : ((canonRulesRes.data ?? []) as CanonRule[]);

  let events = (eventsRes.data ?? []) as LoreEvent[];
  let canonChecks = (canonChecksRes.data ?? []) as CanonCheck[];

  // Airtight per-visitor demo session isolation:
  // Never leak unpublished legacy (demo_session_id = null) drafts or another visitor's drafts.
  if (demoSessionId && !publishedOnly) {
    events = events.filter((e) => {
      if (!("demo_session_id" in e)) return true;
      return (
        e.demo_session_id === demoSessionId ||
        (e.demo_session_id === null && e.is_published)
      );
    });
    canonChecks = canonChecks.filter((c) => {
      if (!("demo_session_id" in c)) return true;
      return c.demo_session_id === demoSessionId;
    });
    canonRules = canonRules.filter(
      (r) => r.demo_session_id === null || r.demo_session_id === demoSessionId
    );
  }

  const eventIds = new Set(events.map((e) => e.id));
  const participants = ((participantsRes.data ?? []) as EventParticipant[]).filter(
    (p) => eventIds.has(p.event_id)
  );

  return {
    world: world as World,
    factions: (factionsRes.data ?? []) as Faction[],
    locations: (locationsRes.data ?? []) as Location[],
    characters: (charactersRes.data ?? []) as Character[],
    events,
    participants,
    relationships: (relationshipsRes.data ?? []) as CharacterRelationship[],
    canonChecks,
    canonRules,
  };
}

export async function fetchPublishedWorldBundleBySlug(
  client: AnyBackendClient,
  slug: string
): Promise<WorldBundle | null> {
  const { data: world, error } = await client
    .from("worlds")
    .select("id")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch public world: ${error.message}`);
  }
  if (!world) {
    return null;
  }

  return fetchWorldBundleById(client, world.id, { publishedOnly: true });
}
