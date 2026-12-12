-- Add Row-Level Security (RLS) policies and role grants for LoreKeeper
-- Strict owner-only private drafting; public read-only access for published canon and the pre-seeded demo world.

-- ===================== WORLDS =====================
create policy "worlds_select_public_demo_or_own"
  on public.worlds for select
  to anon, authenticated
  using (
    is_published = true
    or is_demo = true
    or owner_id = (select auth.uid())
  );

create policy "worlds_insert_own"
  on public.worlds for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and is_demo = false
  );

create policy "worlds_update_own"
  on public.worlds for update
  to authenticated
  using (owner_id = (select auth.uid()) and is_demo = false)
  with check (owner_id = (select auth.uid()) and is_demo = false);

create policy "worlds_delete_own"
  on public.worlds for delete
  to authenticated
  using (owner_id = (select auth.uid()) and is_demo = false);

grant select on public.worlds to anon, authenticated;
grant insert, update, delete on public.worlds to authenticated;

-- ===================== FACTIONS =====================
create policy "factions_select_public_demo_or_own"
  on public.factions for select
  to anon, authenticated
  using (
    is_published = true
    or owner_id = (select auth.uid())
    or exists (
      select 1 from public.worlds w
      where w.id = world_id and w.is_demo = true
    )
  );

create policy "factions_insert_own"
  on public.factions for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.worlds w
      where w.id = world_id and w.owner_id = (select auth.uid()) and w.is_demo = false
    )
  );

create policy "factions_update_own"
  on public.factions for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "factions_delete_own"
  on public.factions for delete
  to authenticated
  using (owner_id = (select auth.uid()));

grant select on public.factions to anon, authenticated;
grant insert, update, delete on public.factions to authenticated;

-- ===================== LOCATIONS =====================
create policy "locations_select_public_demo_or_own"
  on public.locations for select
  to anon, authenticated
  using (
    is_published = true
    or owner_id = (select auth.uid())
    or exists (
      select 1 from public.worlds w
      where w.id = world_id and w.is_demo = true
    )
  );

create policy "locations_insert_own"
  on public.locations for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.worlds w
      where w.id = world_id and w.owner_id = (select auth.uid()) and w.is_demo = false
    )
  );

create policy "locations_update_own"
  on public.locations for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "locations_delete_own"
  on public.locations for delete
  to authenticated
  using (owner_id = (select auth.uid()));

grant select on public.locations to anon, authenticated;
grant insert, update, delete on public.locations to authenticated;

-- ===================== CHARACTERS =====================
create policy "characters_select_public_demo_or_own"
  on public.characters for select
  to anon, authenticated
  using (
    is_published = true
    or owner_id = (select auth.uid())
    or exists (
      select 1 from public.worlds w
      where w.id = world_id and w.is_demo = true
    )
  );

create policy "characters_insert_own"
  on public.characters for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.worlds w
      where w.id = world_id and w.owner_id = (select auth.uid()) and w.is_demo = false
    )
  );

create policy "characters_update_own"
  on public.characters for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "characters_delete_own"
  on public.characters for delete
  to authenticated
  using (owner_id = (select auth.uid()));

grant select on public.characters to anon, authenticated;
grant insert, update, delete on public.characters to authenticated;

-- ===================== EVENTS =====================
create policy "events_select_public_demo_or_own"
  on public.events for select
  to anon, authenticated
  using (
    is_published = true
    or owner_id = (select auth.uid())
    or exists (
      select 1 from public.worlds w
      where w.id = world_id and w.is_demo = true
    )
  );

create policy "events_insert_own"
  on public.events for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.worlds w
      where w.id = world_id and w.owner_id = (select auth.uid()) and w.is_demo = false
    )
  );

create policy "events_update_own"
  on public.events for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "events_delete_own"
  on public.events for delete
  to authenticated
  using (owner_id = (select auth.uid()));

grant select on public.events to anon, authenticated;
grant insert, update, delete on public.events to authenticated;

-- ===================== EVENT PARTICIPANTS =====================
create policy "event_participants_select_visible"
  on public.event_participants for select
  to anon, authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.events e
      join public.worlds w on w.id = e.world_id
      where e.id = event_id
        and (e.is_published = true or w.is_demo = true)
    )
  );

create policy "event_participants_insert_own"
  on public.event_participants for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.worlds w
      where w.id = world_id and w.owner_id = (select auth.uid()) and w.is_demo = false
    )
  );

create policy "event_participants_update_own"
  on public.event_participants for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "event_participants_delete_own"
  on public.event_participants for delete
  to authenticated
  using (owner_id = (select auth.uid()));

grant select on public.event_participants to anon, authenticated;
grant insert, update, delete on public.event_participants to authenticated;

-- ===================== CHARACTER RELATIONSHIPS =====================
create policy "char_rel_select_public_demo_or_own"
  on public.character_relationships for select
  to anon, authenticated
  using (
    owner_id = (select auth.uid())
    or (
      is_published = true
      and exists (
        select 1 from public.worlds w
        where w.id = world_id and (w.is_published = true or w.is_demo = true)
      )
    )
  );

create policy "char_rel_insert_own"
  on public.character_relationships for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.worlds w
      where w.id = world_id and w.owner_id = (select auth.uid()) and w.is_demo = false
    )
  );

create policy "char_rel_update_own"
  on public.character_relationships for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "char_rel_delete_own"
  on public.character_relationships for delete
  to authenticated
  using (owner_id = (select auth.uid()));

grant select on public.character_relationships to anon, authenticated;
grant insert, update, delete on public.character_relationships to authenticated;

-- ===================== CANON CHECKS =====================
-- Continuity findings on private creator worlds stay strictly private to the owner.
-- Demo world findings are readable on /demo so judges can inspect the Canon Linter output.
create policy "canon_checks_select_demo_or_own"
  on public.canon_checks for select
  to anon, authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.worlds w
      where w.id = world_id and w.is_demo = true
    )
  );

create policy "canon_checks_insert_own"
  on public.canon_checks for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

create policy "canon_checks_update_own"
  on public.canon_checks for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "canon_checks_delete_own"
  on public.canon_checks for delete
  to authenticated
  using (owner_id = (select auth.uid()));

grant select on public.canon_checks to anon, authenticated;
grant insert, update, delete on public.canon_checks to authenticated;

-- ===================== RPC GRANTS =====================
grant execute on function public.check_deterministic_canon(uuid) to anon, authenticated;
