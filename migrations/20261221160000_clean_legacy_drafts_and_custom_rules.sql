-- Clean legacy unscoped demo drafts & add Author-Defined Custom Canon Rules (CANON-CUSTOM)

-- 1. Permanently remove any legacy non-seeded draft events on The Shattered Reach
--    that were created before per-visitor demo_session_id isolation existed.
delete from public.events
where world_id = '10000000-0000-4000-8000-000000000001'
  and demo_session_id is null
  and id not in (
    '60000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000002',
    '60000000-0000-4000-8000-000000000003',
    '60000000-0000-4000-8000-000000000004',
    '60000000-0000-4000-8000-000000000005',
    '60000000-0000-4000-8000-000000000006'
  );

delete from public.canon_checks
where world_id = '10000000-0000-4000-8000-000000000001'
  and demo_session_id is null;

-- 2. Author-Defined Custom Canon Rules table (relational, compiled in PostgreSQL 17)
create table if not exists public.canon_rules (
  id                   uuid primary key default gen_random_uuid(),
  world_id             uuid not null references public.worlds (id) on delete cascade,
  owner_id             text not null default auth.uid(),
  demo_session_id      text,
  name                 text not null,
  rule_type            text not null check (
    rule_type in (
      'character_forbids_location',
      'character_forbids_tag',
      'location_forbids_tag'
    )
  ),
  subject_character_id uuid references public.characters (id) on delete cascade,
  target_location_id   uuid references public.locations (id) on delete cascade,
  forbidden_tag        text,
  is_active            boolean not null default true,
  created_at           timestamptz not null default now()
);

create index if not exists idx_canon_rules_world_session
  on public.canon_rules (world_id, demo_session_id);

create index if not exists idx_canon_rules_owner_id
  on public.canon_rules (owner_id);

alter table public.canon_rules enable row level security;

drop policy if exists "canon_rules_select_demo_or_own" on public.canon_rules;
create policy "canon_rules_select_demo_or_own"
  on public.canon_rules for select
  to anon, authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.worlds w
      where w.id = world_id
        and w.is_demo = true
    )
  );

drop policy if exists "canon_rules_insert_own" on public.canon_rules;
create policy "canon_rules_insert_own"
  on public.canon_rules for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.worlds w
      where w.id = world_id
        and w.owner_id = (select auth.uid())
    )
  );

drop policy if exists "canon_rules_update_own" on public.canon_rules;
create policy "canon_rules_update_own"
  on public.canon_rules for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "canon_rules_delete_own" on public.canon_rules;
create policy "canon_rules_delete_own"
  on public.canon_rules for delete
  to authenticated
  using (owner_id = (select auth.uid()));

grant select on public.canon_rules to anon, authenticated;
grant insert, update, delete on public.canon_rules to authenticated;

-- 3. Update Deterministic PostgreSQL 17 Canon Compiler RPC:
--    - 5 built-in rules (CANON-001..005)
--    - Airtight demo session isolation (never leaks unpublished unscoped drafts)
--    - Check #6: Author-defined custom rules (CANON-CUSTOM)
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
  -- 1. CANON-001: Posthumous character participation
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
    and (
      p_demo_session_id is null
      or (e.demo_session_id is null and e.is_published = true)
      or e.demo_session_id = p_demo_session_id
    )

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
    and e.is_flashback = false
    and c.birth_year is not null
    and e.year < c.birth_year
    and (
      p_demo_session_id is null
      or (e.demo_session_id is null and e.is_published = true)
      or e.demo_session_id = p_demo_session_id
    )

  union all

  -- 3. CANON-003: Event set in a destroyed location after its destruction year
  select
    e.id as event_id,
    e.title as event_title,
    e.year as event_year,
    null::uuid as character_id,
    null::text as character_name,
    'destroyed_location_conflict'::text as contradiction_type,
    'critical'::text as severity,
    ('"' || e.title || '" takes place in ruined ' || l.name)::text as title,
    (
      'Event "' || e.title || '" is set at ' || l.name || ' in Year ' || e.year::text ||
      ', which is ' || (e.year - l.destroyed_year)::text ||
      ' years after ' || l.name || ' was destroyed in Year ' || l.destroyed_year::text || '.'
    )::text as explanation,
    (
      'locations.destroyed_year = ' || l.destroyed_year::text ||
      ' | locations.status = ' || l.status ||
      ' | events.year = ' || e.year::text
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
    and (
      p_demo_session_id is null
      or (e.demo_session_id is null and e.is_published = true)
      or e.demo_session_id = p_demo_session_id
    )

  union all

  -- 4. CANON-004: Event set in a location before its founded_year
  select
    e.id as event_id,
    e.title as event_title,
    e.year as event_year,
    null::uuid as character_id,
    null::text as character_name,
    'unbuilt_location_conflict'::text as contradiction_type,
    'warning'::text as severity,
    ('"' || e.title || '" occurs before ' || l.name || ' was founded')::text as title,
    (
      'Event "' || e.title || '" is set at ' || l.name || ' in Year ' || e.year::text ||
      ', which is ' || (l.founded_year - e.year)::text ||
      ' years before ' || l.name || ' was founded in Year ' || l.founded_year::text || '.'
    )::text as explanation,
    (
      'locations.founded_year = ' || l.founded_year::text ||
      ' | events.year = ' || e.year::text
    )::text as evidence,
    'move_event_year'::text as suggested_fix_action,
    ('Move "' || e.title || '" to Year ' || (l.founded_year + 1)::text)::text as suggested_fix_label,
    jsonb_build_object(
      'event_id', e.id,
      'new_year', l.founded_year + 1
    ) as suggested_fix_payload
  from public.events e
  join public.locations l on l.id = e.location_id
  where e.world_id = p_world_id
    and e.is_flashback = false
    and l.founded_year is not null
    and e.year < l.founded_year
    and (
      p_demo_session_id is null
      or (e.demo_session_id is null and e.is_published = true)
      or e.demo_session_id = p_demo_session_id
    )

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
    and (
      p_demo_session_id is null
      or (e.demo_session_id is null and e.is_published = true)
      or e.demo_session_id = p_demo_session_id
    )

  union all

  -- 6a. CANON-CUSTOM: Author-defined rule (character_forbids_location)
  select
    e.id as event_id,
    e.title as event_title,
    e.year as event_year,
    c.id as character_id,
    c.name as character_name,
    'custom_canon_rule'::text as contradiction_type,
    'critical'::text as severity,
    ('Custom rule violated: ' || r.name)::text as title,
    (
      c.name || ' appears at ' || l.name || ' in "' || e.title ||
      '" (Year ' || e.year::text || '), violating author-defined rule "' || r.name || '".'
    )::text as explanation,
    (
      'canon_rules.rule_type = ''character_forbids_location''' ||
      ' | character = ' || c.name ||
      ' | location = ' || l.name
    )::text as evidence,
    'remove_participant'::text as suggested_fix_action,
    ('Remove ' || c.name || ' from "' || e.title || '"')::text as suggested_fix_label,
    jsonb_build_object(
      'event_id', e.id,
      'remove_character_id', c.id,
      'alt_mark_flashback', true
    ) as suggested_fix_payload
  from public.canon_rules r
  join public.events e on e.world_id = r.world_id
  join public.event_participants ep on ep.event_id = e.id and ep.character_id = r.subject_character_id
  join public.characters c on c.id = r.subject_character_id
  join public.locations l on l.id = r.target_location_id
  where r.world_id = p_world_id
    and r.is_active = true
    and r.rule_type = 'character_forbids_location'
    and e.is_flashback = false
    and e.location_id = r.target_location_id
    and (
      p_demo_session_id is null
      or (e.demo_session_id is null and e.is_published = true)
      or e.demo_session_id = p_demo_session_id
    )
    and (
      p_demo_session_id is null
      or r.demo_session_id is null
      or r.demo_session_id = p_demo_session_id
    )

  union all

  -- 6b. CANON-CUSTOM: Author-defined rule (character_forbids_tag)
  select
    e.id as event_id,
    e.title as event_title,
    e.year as event_year,
    c.id as character_id,
    c.name as character_name,
    'custom_canon_rule'::text as contradiction_type,
    'critical'::text as severity,
    ('Custom rule violated: ' || r.name)::text as title,
    (
      c.name || ' participates in "' || e.title || '" (Year ' || e.year::text ||
      ') tagged "' || r.forbidden_tag || '", violating author-defined rule "' || r.name || '".'
    )::text as explanation,
    (
      'canon_rules.rule_type = ''character_forbids_tag''' ||
      ' | character = ' || c.name ||
      ' | forbidden_tag = ''' || r.forbidden_tag || ''''
    )::text as evidence,
    'remove_event_tag'::text as suggested_fix_action,
    ('Remove "' || r.forbidden_tag || '" tag from "' || e.title || '"')::text as suggested_fix_label,
    jsonb_build_object(
      'event_id', e.id,
      'remove_tag', r.forbidden_tag,
      'remove_character_id', c.id,
      'alt_mark_flashback', true
    ) as suggested_fix_payload
  from public.canon_rules r
  join public.events e on e.world_id = r.world_id
  join public.event_participants ep on ep.event_id = e.id and ep.character_id = r.subject_character_id
  join public.characters c on c.id = r.subject_character_id
  where r.world_id = p_world_id
    and r.is_active = true
    and r.rule_type = 'character_forbids_tag'
    and e.is_flashback = false
    and r.forbidden_tag is not null
    and length(trim(r.forbidden_tag)) > 0
    and exists (
      select 1
      from unnest(coalesce(e.event_tags, '{}'::text[])) as t(tag)
      where lower(trim(t.tag)) = lower(trim(r.forbidden_tag))
    )
    and (
      p_demo_session_id is null
      or (e.demo_session_id is null and e.is_published = true)
      or e.demo_session_id = p_demo_session_id
    )
    and (
      p_demo_session_id is null
      or r.demo_session_id is null
      or r.demo_session_id = p_demo_session_id
    )

  union all

  -- 6c. CANON-CUSTOM: Author-defined rule (location_forbids_tag)
  select
    e.id as event_id,
    e.title as event_title,
    e.year as event_year,
    null::uuid as character_id,
    null::text as character_name,
    'custom_canon_rule'::text as contradiction_type,
    'critical'::text as severity,
    ('Custom rule violated: ' || r.name)::text as title,
    (
      'Event "' || e.title || '" at ' || l.name || ' (Year ' || e.year::text ||
      ') carries tag "' || r.forbidden_tag || '", violating author-defined rule "' || r.name || '".'
    )::text as explanation,
    (
      'canon_rules.rule_type = ''location_forbids_tag''' ||
      ' | location = ' || l.name ||
      ' | forbidden_tag = ''' || r.forbidden_tag || ''''
    )::text as evidence,
    'remove_event_tag'::text as suggested_fix_action,
    ('Remove "' || r.forbidden_tag || '" tag from "' || e.title || '"')::text as suggested_fix_label,
    jsonb_build_object(
      'event_id', e.id,
      'remove_tag', r.forbidden_tag,
      'alt_mark_flashback', true
    ) as suggested_fix_payload
  from public.canon_rules r
  join public.events e on e.world_id = r.world_id
  join public.locations l on l.id = r.target_location_id
  where r.world_id = p_world_id
    and r.is_active = true
    and r.rule_type = 'location_forbids_tag'
    and e.is_flashback = false
    and e.location_id = r.target_location_id
    and r.forbidden_tag is not null
    and length(trim(r.forbidden_tag)) > 0
    and exists (
      select 1
      from unnest(coalesce(e.event_tags, '{}'::text[])) as t(tag)
      where lower(trim(t.tag)) = lower(trim(r.forbidden_tag))
    )
    and (
      p_demo_session_id is null
      or (e.demo_session_id is null and e.is_published = true)
      or e.demo_session_id = p_demo_session_id
    )
    and (
      p_demo_session_id is null
      or r.demo_session_id is null
      or r.demo_session_id = p_demo_session_id
    );
$$;

grant execute on function public.check_deterministic_canon(uuid, text) to anon, authenticated;
