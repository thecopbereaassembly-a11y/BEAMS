-- ============================================================================
-- BEAMS · 99 · Role requests — self sign-up with admin approval
-- Depends on: 10 (app_user, assembly, role), 95 (set_updated_at, log_activity),
--             90 (auth_is_super_admin)
--
-- Anyone may sign up. They get the Member role straight away; every other role
-- they ask for is recorded HERE as a pending request and grants nothing until
-- someone with `user.manage` approves it. Approval is what writes the
-- user_assembly_role row — this table never confers access by itself.
-- ============================================================================

create table role_request (
  id             uuid primary key default gen_random_uuid(),
  assembly_id    uuid not null references assembly(id),
  app_user_id    uuid not null references app_user(id),
  role_id        uuid not null references role(id),
  status         text not null default 'pending'
                 check (status in ('pending','approved','declined')),
  requested_at   timestamptz not null default now(),
  decided_at     timestamptz,
  decided_by     uuid references app_user(id),
  decision_note  text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- At most one OPEN request per person/role/assembly; history is kept.
create unique index role_request_one_pending
  on role_request (app_user_id, assembly_id, role_id)
  where status = 'pending';

create index role_request_assembly_status on role_request (assembly_id, status);

create trigger trg_role_request_updated_at
  before update on role_request
  for each row execute function set_updated_at();

-- Who asked for what, and who approved it, is audit-critical.
create trigger trg_role_request_audit
  after insert or update or delete on role_request
  for each row execute function log_activity();

-- A user reads their own requests (shown on "My profile"). All writes and the
-- admin review list go through the server's service role after an explicit
-- `user.manage` check, the same pattern as user management.
alter table role_request enable row level security;
create policy role_request_self_read on role_request for select using (
  app_user_id = auth.uid() or auth_is_super_admin()
);
