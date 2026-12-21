-- Add demo_session_id isolation for concurrent /demo judges and locations.founded_year for 4th deterministic SQL canon check

-- 1. Session isolation columns & indexes for /demo sandbox
alter table public.events
  add column if not exists demo_session_id text;

create index if not exists events_world_demo_session_idx
  on public.events (world_id, demo_session_id);

alter table public.canon_checks
  add column if not exists demo_session_id text;

create index if not exists canon_checks_world_demo_session_idx
  on public.canon_checks (world_id, demo_session_id);

-- 2. Location founding year for 4th deterministic check (Unbuilt Location Conflict)
alter table public.locations
  add column if not exists founded_year integer;

-- Backfill realistic founding years for The Shattered Reach seeded locations
-- (all strictly earlier than the earliest seeded event in Year 370 so baseline canon stays clean)
update public.locations
set founded_year = case id
  when '30000000-0000-4000-8000-000000000001' then 215 -- Solis Gate (Sunspire Covenant founded 210)
  when '30000000-0000-4000-8000-000000000002' then 240 -- Citadel of Khazara (destroyed 402)
  when '30000000-0000-4000-8000-000000000003' then 150 -- Ashfield Basin (settled frontier)
  when '30000000-0000-4000-8000-000000000004' then 185 -- Thornhaven Sanctuary (Verdant Veil founded 180)
  when '30000000-0000-4000-8000-000000000005' then 275 -- Foundry Port Vael (Ironclad Directorate founded 265)
  else founded_year
end
where world_id = '10000000-0000-4000-8000-000000000001'
  and founded_year is null;

-- 3. Drop old 1-arg overload so 2-arg function with default null resolves unambiguously
drop function if exists public.check_deterministic_canon(uuid);

-- Deterministic PostgreSQL 17 Canon Linter RPC (SECURITY INVOKER so RLS applies automatically)
-- Supports optional p_demo_session_id for isolated concurrent /demo sessions.
create or replace function public.check_deterministic_canon(
  p_world_id uuid,
  p_demo_session_id text default null
)
returns table (
  event_id uuid,
  event_title text,
  event_year integer,
  character_id uuid,
  character_name text,
  contradiction_type text,
  severity text,
  title text,
  explanation text,
  evidence text,
  suggested_fix_action text,
  suggested_fix_label text,
  suggested_fix_payload jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  -- 1. Posthumous character participation (event after recorded death year, not marked as flashback)
  select
    e.id as event_id,
    e.title as event_title,
    e.year as event_year,
    c.id as character_id,
    c.name as character_name,
    'posthumous_participation'::text as contradiction_type,
    'critical'::text as severity,
    (c.name || ' appears after recorded death')::text as title,
    (
      c.name || ' (' || coalesce(ep.role, 'Participant') || ') appears in "' || e.title ||
      '" in Year ' || e.year::text || ', which is ' || (e.year - c.death_year)::text ||
      ' years after their recorded death in Year ' || c.death_year::text || '.'
    )::text as explanation,
    (
      'characters.death_year = ' || c.death_year::text ||
      ' | events.year = ' || e.year::text ||
      ' | events.is_flashback = false'
    )::text as evidence,
    'move_event_year'::text as suggested_fix_action,
    ('Move "' || e.title || '" to Year ' || (c.death_year - 1)::text)::text as suggested_fix_label,
    jsonb_build_object(
      'event_id', e.id,
      'new_year', c.death_year - 1,
      'alt_mark_flashback', true
    ) as suggested_fix_payload
  from public.events e
  join public.event_participants ep on ep.event_id = e.id
  join public.characters c on c.id = ep.character_id
  where e.world_id = p_world_id
    and e.is_flashback = false
    and c.death_year is not null
    and e.year > c.death_year
    and (p_demo_session_id is null or e.demo_session_id is null or e.demo_session_id = p_demo_session_id)

  union all

  -- 2. Pre-birth character participation
  select
    e.id as event_id,
    e.title as event_title,
    e.year as event_year,
    c.id as character_id,
    c.name as character_name,
    'pre_birth_participation'::text as contradiction_type,
    'critical'::text as severity,
    (c.name || ' appears before birth year')::text as title,
    (
      c.name || ' appears in "' || e.title || '" in Year ' || e.year::text ||
      ', which is ' || (c.birth_year - e.year)::text ||
      ' years before their recorded birth in Year ' || c.birth_year::text || '.'
    )::text as explanation,
    (
      'characters.birth_year = ' || c.birth_year::text ||
      ' | events.year = ' || e.year::text
    )::text as evidence,
    'move_event_year'::text as suggested_fix_action,
    ('Move "' || e.title || '" to Year ' || (c.birth_year + 18)::text)::text as suggested_fix_label,
    jsonb_build_object(
      'event_id', e.id,
      'new_year', c.birth_year + 18
    ) as suggested_fix_payload
  from public.events e
  join public.event_participants ep on ep.event_id = e.id
  join public.characters c on c.id = ep.character_id
  where e.world_id = p_world_id
    and c.birth_year is not null
    and e.year < c.birth_year
    and (p_demo_session_id is null or e.demo_session_id is null or e.demo_session_id = p_demo_session_id)

  union all

  -- 3. Destroyed location conflict (event after location destroyed_year, not marked as flashback)
  select
    e.id as event_id,
    e.title as event_title,
    e.year as event_year,
    null::uuid as character_id,
    null::text as character_name,
    'destroyed_location_conflict'::text as contradiction_type,
    'critical'::text as severity,
    (e.title || ' occurs after ' || l.name || ' was destroyed')::text as title,
    (
      '"' || e.title || '" is set at ' || l.name || ' in Year ' || e.year::text ||
      ', which is ' || (e.year - l.destroyed_year)::text ||
      ' years after ' || l.name || ' was destroyed in Year ' || l.destroyed_year::text || '.'
    )::text as explanation,
    (
      'locations.destroyed_year = ' || l.destroyed_year::text ||
      ' | events.year = ' || e.year::text ||
      ' | events.is_flashback = false'
    )::text as evidence,
    'move_event_year'::text as suggested_fix_action,
    ('Move "' || e.title || '" to Year ' || (l.destroyed_year - 1)::text)::text as suggested_fix_label,
    jsonb_build_object(
      'event_id', e.id,
      'new_year', l.destroyed_year - 1,
      'alt_mark_flashback', true
    ) as suggested_fix_payload
  from public.events e
  join public.locations l on l.id = e.location_id
  where e.world_id = p_world_id
    and e.is_flashback = false
    and l.destroyed_year is not null
    and e.year > l.destroyed_year
    and (p_demo_session_id is null or e.demo_session_id is null or e.demo_session_id = p_demo_session_id)

  union all

  -- 4. Unbuilt location conflict (event before location founded_year, not marked as flashback)
  select
    e.id as event_id,
    e.title as event_title,
    e.year as event_year,
    null::uuid as character_id,
    null::text as character_name,
    'unbuilt_location_conflict'::text as contradiction_type,
    'critical'::text as severity,
    (e.title || ' occurs before ' || l.name || ' was founded')::text as title,
    (
      '"' || e.title || '" is set at ' || l.name || ' in Year ' || e.year::text ||
      ', which is ' || (l.founded_year - e.year)::text ||
      ' years before ' || l.name || ' was founded in Year ' || l.founded_year::text || '.'
    )::text as explanation,
    (
      'locations.founded_year = ' || l.founded_year::text ||
      ' | events.year = ' || e.year::text ||
      ' | events.is_flashback = false'
    )::text as evidence,
    'move_event_year'::text as suggested_fix_action,
    ('Move "' || e.title || '" to Year ' || l.founded_year::text)::text as suggested_fix_label,
    jsonb_build_object(
      'event_id', e.id,
      'new_year', l.founded_year,
      'alt_mark_flashback', true
    ) as suggested_fix_payload
  from public.events e
  join public.locations l on l.id = e.location_id
  where e.world_id = p_world_id
    and e.is_flashback = false
    and l.founded_year is not null
    and e.year < l.founded_year
    and (p_demo_session_id is null or e.demo_session_id is null or e.demo_session_id = p_demo_session_id);
$$;

grant execute on function public.check_deterministic_canon(uuid, text) to anon, authenticated;
