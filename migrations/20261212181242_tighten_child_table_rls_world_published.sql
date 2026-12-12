-- Tighten child-table SELECT RLS policies so that child rows marked is_published = true
-- are NEVER publicly readable if their parent world is unpublished (is_published = false and is_demo = false).

-- ===================== FACTIONS =====================
drop policy if exists "factions_select_public_demo_or_own" on public.factions;
create policy "factions_select_public_demo_or_own"
  on public.factions for select
  to anon, authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.worlds w
      where w.id = world_id
        and (
          w.is_demo = true
          or (w.is_published = true and public.factions.is_published = true)
        )
    )
  );

-- ===================== LOCATIONS =====================
drop policy if exists "locations_select_public_demo_or_own" on public.locations;
create policy "locations_select_public_demo_or_own"
  on public.locations for select
  to anon, authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.worlds w
      where w.id = world_id
        and (
          w.is_demo = true
          or (w.is_published = true and public.locations.is_published = true)
        )
    )
  );

-- ===================== CHARACTERS =====================
drop policy if exists "characters_select_public_demo_or_own" on public.characters;
create policy "characters_select_public_demo_or_own"
  on public.characters for select
  to anon, authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.worlds w
      where w.id = world_id
        and (
          w.is_demo = true
          or (w.is_published = true and public.characters.is_published = true)
        )
    )
  );

-- ===================== EVENTS =====================
drop policy if exists "events_select_public_demo_or_own" on public.events;
create policy "events_select_public_demo_or_own"
  on public.events for select
  to anon, authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.worlds w
      where w.id = world_id
        and (
          w.is_demo = true
          or (w.is_published = true and public.events.is_published = true)
        )
    )
  );

-- ===================== EVENT PARTICIPANTS =====================
drop policy if exists "event_participants_select_visible" on public.event_participants;
create policy "event_participants_select_visible"
  on public.event_participants for select
  to anon, authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.events e
      join public.worlds w on w.id = e.world_id
      where e.id = event_id
        and (
          w.is_demo = true
          or (w.is_published = true and e.is_published = true)
        )
    )
  );
