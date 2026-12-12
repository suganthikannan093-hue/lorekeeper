-- Create LoreKeeper core relational schema (PostgreSQL 17 / Amplify Gen 3)

create table public.worlds (
  id           uuid primary key default gen_random_uuid(),
  owner_id     text not null default auth.uid(),
  slug         text not null unique,
  name         text not null,
  tagline      text not null default '',
  summary      text not null default '',
  era_label    text not null default 'Year',
  is_published boolean not null default false,
  is_demo      boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index worlds_owner_idx on public.worlds (owner_id);
create index worlds_slug_idx on public.worlds (slug);
alter table public.worlds enable row level security;

create table public.factions (
  id             uuid primary key default gen_random_uuid(),
  world_id       uuid not null references public.worlds (id) on delete cascade,
  owner_id       text not null default auth.uid(),
  name           text not null,
  motto          text not null default '',
  alignment      text not null default 'Neutral',
  color          text not null default '#d97706',
  founded_year   integer,
  dissolved_year integer,
  description    text not null default '',
  is_published   boolean not null default false,
  created_at     timestamptz not null default now()
);

create index factions_world_idx on public.factions (world_id);
create index factions_owner_idx on public.factions (owner_id);
alter table public.factions enable row level security;

create table public.locations (
  id                     uuid primary key default gen_random_uuid(),
  world_id               uuid not null references public.worlds (id) on delete cascade,
  owner_id               text not null default auth.uid(),
  controlling_faction_id uuid references public.factions (id) on delete set null,
  name                   text not null,
  region                 text not null default '',
  status                 text not null default 'Active',
  destroyed_year         integer,
  description            text not null default '',
  is_published           boolean not null default false,
  created_at             timestamptz not null default now()
);

create index locations_world_idx on public.locations (world_id);
create index locations_owner_idx on public.locations (owner_id);
create index locations_faction_idx on public.locations (controlling_faction_id);
alter table public.locations enable row level security;

create table public.characters (
  id           uuid primary key default gen_random_uuid(),
  world_id     uuid not null references public.worlds (id) on delete cascade,
  owner_id     text not null default auth.uid(),
  faction_id   uuid references public.factions (id) on delete set null,
  name         text not null,
  title        text not null default '',
  status       text not null default 'Alive',
  birth_year   integer,
  death_year   integer,
  traits       text not null default '',
  bio          text not null default '',
  is_published boolean not null default false,
  created_at   timestamptz not null default now()
);

create index characters_world_idx on public.characters (world_id);
create index characters_owner_idx on public.characters (owner_id);
create index characters_faction_idx on public.characters (faction_id);
alter table public.characters enable row level security;

create table public.events (
  id           uuid primary key default gen_random_uuid(),
  world_id     uuid not null references public.worlds (id) on delete cascade,
  owner_id     text not null default auth.uid(),
  location_id  uuid references public.locations (id) on delete set null,
  title        text not null,
  year         integer not null,
  category     text not null default 'Historical',
  summary      text not null default '',
  is_flashback boolean not null default false,
  is_published boolean not null default false,
  created_at   timestamptz not null default now()
);

create index events_world_year_idx on public.events (world_id, year);
create index events_owner_idx on public.events (owner_id);
create index events_location_idx on public.events (location_id);
alter table public.events enable row level security;

create table public.event_participants (
  id           uuid primary key default gen_random_uuid(),
  world_id     uuid not null references public.worlds (id) on delete cascade,
  owner_id     text not null default auth.uid(),
  event_id     uuid not null references public.events (id) on delete cascade,
  character_id uuid not null references public.characters (id) on delete cascade,
  role         text not null default 'Participant',
  created_at   timestamptz not null default now(),
  unique (event_id, character_id)
);

create index event_participants_world_idx on public.event_participants (world_id);
create index event_participants_event_idx on public.event_participants (event_id);
create index event_participants_character_idx on public.event_participants (character_id);
create index event_participants_owner_idx on public.event_participants (owner_id);
alter table public.event_participants enable row level security;

create table public.character_relationships (
  id                  uuid primary key default gen_random_uuid(),
  world_id            uuid not null references public.worlds (id) on delete cascade,
  owner_id            text not null default auth.uid(),
  source_character_id uuid not null references public.characters (id) on delete cascade,
  target_character_id uuid not null references public.characters (id) on delete cascade,
  relation_type       text not null,
  notes               text not null default '',
  is_published        boolean not null default true,
  created_at          timestamptz not null default now(),
  check (source_character_id <> target_character_id)
);

create index char_rel_world_idx on public.character_relationships (world_id);
create index char_rel_owner_idx on public.character_relationships (owner_id);
alter table public.character_relationships enable row level security;

create table public.canon_checks (
  id                    uuid primary key default gen_random_uuid(),
  world_id              uuid not null references public.worlds (id) on delete cascade,
  owner_id              text not null default auth.uid(),
  event_id              uuid references public.events (id) on delete cascade,
  character_id          uuid references public.characters (id) on delete set null,
  source                text not null check (source in ('sql_deterministic', 'bedrock_llm')),
  severity              text not null check (severity in ('critical', 'warning', 'info')),
  contradiction_type    text not null,
  title                 text not null,
  explanation           text not null,
  evidence              text not null default '',
  suggested_fix_action  text not null default 'dismiss',
  suggested_fix_label   text not null default 'Dismiss finding',
  suggested_fix_payload jsonb not null default '{}'::jsonb,
  status                text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  model_id              text not null default 'postgresql-17',
  created_at            timestamptz not null default now(),
  resolved_at           timestamptz
);

create index canon_checks_world_status_idx on public.canon_checks (world_id, status);
create index canon_checks_owner_idx on public.canon_checks (owner_id);
create index canon_checks_event_idx on public.canon_checks (event_id);
alter table public.canon_checks enable row level security;

-- Deterministic PostgreSQL 17 Canon Linter RPC (SECURITY INVOKER so RLS applies automatically)
create or replace function public.check_deterministic_canon(p_world_id uuid)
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

  union all

  -- 3. Event occurring at a location after its recorded destruction year
  select
    e.id as event_id,
    e.title as event_title,
    e.year as event_year,
    null::uuid as character_id,
    null::text as character_name,
    'destroyed_location_conflict'::text as contradiction_type,
    'critical'::text as severity,
    ('Event set at ' || l.name || ' after its destruction')::text as title,
    (
      '"' || e.title || '" takes place at ' || l.name || ' in Year ' || e.year::text ||
      ', but ' || l.name || ' was recorded as destroyed in Year ' || l.destroyed_year::text || '.'
    )::text as explanation,
    (
      'locations.destroyed_year = ' || l.destroyed_year::text ||
      ' | events.year = ' || e.year::text ||
      ' | events.is_flashback = false'
    )::text as evidence,
    'mark_flashback'::text as suggested_fix_action,
    ('Mark "' || e.title || '" as Flashback')::text as suggested_fix_label,
    jsonb_build_object(
      'event_id', e.id,
      'is_flashback', true
    ) as suggested_fix_payload
  from public.events e
  join public.locations l on l.id = e.location_id
  where e.world_id = p_world_id
    and e.is_flashback = false
    and l.destroyed_year is not null
    and e.year > l.destroyed_year;
$$;
