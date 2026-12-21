-- Add Sworn Vows (CANON-005), event_tags, and Intentional Narrative Exceptions to LoreKeeper

-- 1. Structured Character Vows ("Vows as Data")
alter table public.characters
  add column if not exists vow_forbids text;

alter table public.characters
  add column if not exists vow_description text;

-- Backfill sworn vows for seeded characters in The Shattered Reach
-- (Baseline seeded events have empty event_tags, so established canon remains 100% clean)
update public.characters
set
  vow_forbids = case id
    when '40000000-0000-4000-8000-000000000004' then 'artillery'
    when '40000000-0000-4000-8000-000000000007' then 'combat'
    else vow_forbids
  end,
  vow_description = case id
    when '40000000-0000-4000-8000-000000000004' then 'The Bloodless Oath — forbids ordering siege or artillery warfare'
    when '40000000-0000-4000-8000-000000000007' then 'Chronicler Neutrality — sworn apolitical archivist, forbids combat participation'
    else vow_description
  end
where world_id = '10000000-0000-4000-8000-000000000001'
  and vow_forbids is null;

-- 2. Structured Event Tags for deterministic vow & rule matching
alter table public.events
  add column if not exists event_tags text[] not null default '{}'::text[];

-- 3. Intentional Narrative Exceptions on canon_checks
alter table public.canon_checks
  add column if not exists exception_reason text;

alter table public.canon_checks
  add column if not exists exception_note text;

alter table public.canon_checks
  drop constraint if exists canon_checks_status_check;

alter table public.canon_checks
  add constraint canon_checks_status_check
  check (status in ('open', 'resolved', 'dismissed', 'exception'));

-- 4. Update Deterministic PostgreSQL 17 Canon Linter RPC with 5th check: CANON-005 (sworn_vow_conflict)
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
  -- 1. CANON-001: Posthumous character participation (event after recorded death year, not marked as flashback)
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

  -- 2. CANON-002: Pre-birth character participation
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

  -- 3. CANON-003: Destroyed location conflict (event after location destroyed_year, not marked as flashback)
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

  -- 4. CANON-004: Unbuilt location conflict (event before location founded_year, not marked as flashback)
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
    and (p_demo_session_id is null or e.demo_session_id is null or e.demo_session_id = p_demo_session_id)

  union all

  -- 5. CANON-005: Sworn-vow conflict ("Vows as Data" in $0 SQL)
  select
    e.id as event_id,
    e.title as event_title,
    e.year as event_year,
    c.id as character_id,
    c.name as character_name,
    'sworn_vow_conflict'::text as contradiction_type,
    'critical'::text as severity,
    (c.name || ' violates sworn vow (' || c.vow_forbids || ')')::text as title,
    (
      c.name || ' (' || coalesce(ep.role, 'Participant') || ') participates in "' || e.title ||
      '" in Year ' || e.year::text || ', which carries tag "' || c.vow_forbids ||
      '". This directly violates ' || coalesce(nullif(c.vow_description, ''), 'their sworn vow forbidding ' || c.vow_forbids) || '.'
    )::text as explanation,
    (
      'characters.vow_forbids = ''' || c.vow_forbids || '''' ||
      ' | events.event_tags = {' || array_to_string(coalesce(e.event_tags, '{}'::text[]), ',') || '}' ||
      ' | events.is_flashback = false'
    )::text as evidence,
    'remove_event_tag'::text as suggested_fix_action,
    ('Remove "' || c.vow_forbids || '" tag from "' || e.title || '"')::text as suggested_fix_label,
    jsonb_build_object(
      'event_id', e.id,
      'remove_tag', c.vow_forbids,
      'remove_character_id', c.id,
      'alt_mark_flashback', true
    ) as suggested_fix_payload
  from public.events e
  join public.event_participants ep on ep.event_id = e.id
  join public.characters c on c.id = ep.character_id
  where e.world_id = p_world_id
    and e.is_flashback = false
    and c.vow_forbids is not null
    and length(trim(c.vow_forbids)) > 0
    and exists (
      select 1
      from unnest(coalesce(e.event_tags, '{}'::text[])) as t(tag)
      where lower(trim(t.tag)) = lower(trim(c.vow_forbids))
    )
    and (p_demo_session_id is null or e.demo_session_id is null or e.demo_session_id = p_demo_session_id);
$$;

grant execute on function public.check_deterministic_canon(uuid, text) to anon, authenticated;
