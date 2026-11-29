-- ============================================================================
-- BEAMS · Announcements — the "Announcement corner" on everyone's home page
-- Depends on: 10 (assembly, app_user), 90 (auth_assembly_id, auth_has_permission,
--             auth_is_super_admin), 95 (set_updated_at, log_activity)
--
-- Every signed-in person in the assembly reads the announcements that are
-- currently showing. Writing needs `communication.write` (secretaries, media
-- team, elders…) — the same people who already send SMS/email.
-- ============================================================================

create table announcement (
  id           uuid primary key default gen_random_uuid(),
  assembly_id  uuid not null references assembly(id),
  title        text not null check (char_length(title) between 1 and 160),
  body         text not null check (char_length(body) between 1 and 4000),
  -- Shown from `starts_on` up to and including `ends_on` (null = no end).
  starts_on    date not null default current_date,
  ends_on      date,
  is_pinned    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  created_by   uuid references app_user(id),
  updated_by   uuid references app_user(id),
  check (ends_on is null or ends_on >= starts_on)
);

create index announcement_current
  on announcement (assembly_id, is_pinned desc, starts_on desc)
  where deleted_at is null;

create trigger trg_announcement_updated_at
  before update on announcement
  for each row execute function set_updated_at();

create trigger trg_announcement_audit
  after insert or update or delete on announcement
  for each row execute function log_activity();

alter table announcement enable row level security;

-- Anyone in the assembly may read live announcements; managers see all
-- (including scheduled and expired ones) so they can edit them.
create policy announcement_read on announcement for select using (
  auth_is_super_admin()
  or (
    assembly_id = auth_assembly_id()
    and deleted_at is null
    and (
      auth_has_permission('communication.write')
      or (
        starts_on <= (now() at time zone 'Africa/Accra')::date
        and (ends_on is null or ends_on >= (now() at time zone 'Africa/Accra')::date)
      )
    )
  )
);

create policy announcement_insert on announcement for insert with check (
  auth_is_super_admin()
  or (assembly_id = auth_assembly_id() and auth_has_permission('communication.write'))
);

create policy announcement_update on announcement for update
  using (
    auth_is_super_admin()
    or (assembly_id = auth_assembly_id() and auth_has_permission('communication.write'))
  )
  with check (
    auth_is_super_admin()
    or (assembly_id = auth_assembly_id() and auth_has_permission('communication.write'))
  );
