-- ============================================================================
-- BEAMS · Counselling for everyone: counsellor directory + private chats
-- Depends on: 10 (role, permission, role_permission, user_assembly_role,
--             app_user), 13 (RLS helpers), 15 (seed RBAC)
--
-- Members choose a counsellor from a directory and chat with them, either
-- anonymously or with their name shown. Only the two people in a conversation
-- can read it — not super admins, not auditors, not other counsellors.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 0. Fix: a role's per-assembly override must WIN over its global default.
--    Before, an override saying "not granted" was ignored whenever the global
--    default said "granted", so unticking a default in Roles & Permissions
--    didn't actually remove it. (No role was affected when this was fixed.)
-- ---------------------------------------------------------------------------
create or replace function auth_has_permission(perm_key text) returns boolean
  language sql stable as $$
  select auth_is_super_admin() or exists (
    select 1
    from user_assembly_role uar
    join permission p on p.key = perm_key
    where uar.app_user_id = auth.uid()
      and uar.assembly_id = auth_assembly_id()
      and uar.is_active
      and uar.deleted_at is null
      and coalesce(
        (select bool_or(rp.is_granted) from role_permission rp
          where rp.role_id = uar.role_id and rp.permission_id = p.id
            and rp.assembly_id = uar.assembly_id),
        (select bool_or(rp.is_granted) from role_permission rp
          where rp.role_id = uar.role_id and rp.permission_id = p.id
            and rp.assembly_id is null),
        false)
  );
$$;

create or replace function public.my_permissions()
returns table (permission_key text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.key
  from permission p
  where exists (
    select 1
    from user_assembly_role uar
    where uar.app_user_id = auth.uid()
      and uar.assembly_id = auth_assembly_id()
      and uar.is_active
      and uar.deleted_at is null
      and coalesce(
        (select bool_or(rp.is_granted) from role_permission rp
          where rp.role_id = uar.role_id and rp.permission_id = p.id
            and rp.assembly_id = uar.assembly_id),
        (select bool_or(rp.is_granted) from role_permission rp
          where rp.role_id = uar.role_id and rp.permission_id = p.id
            and rp.assembly_id is null),
        false)
  )
  union
  -- super admins hold everything
  select p.key from permission p
  where exists (
    select 1 from app_user au
    where au.id = auth.uid() and au.is_super_admin and au.is_active
  );
$$;

-- Who in an assembly currently holds a permission through their roles (same
-- override rule). Server-only: used to list counsellors in the directory.
create or replace function permission_holders(p_assembly uuid, p_perm text)
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select distinct uar.app_user_id
  from user_assembly_role uar
  join permission p on p.key = p_perm
  join app_user au on au.id = uar.app_user_id
                  and au.is_active and au.deleted_at is null
  where uar.assembly_id = p_assembly
    and uar.is_active
    and uar.deleted_at is null
    and coalesce(
      (select bool_or(rp.is_granted) from role_permission rp
        where rp.role_id = uar.role_id and rp.permission_id = p.id
          and rp.assembly_id = uar.assembly_id),
      (select bool_or(rp.is_granted) from role_permission rp
        where rp.role_id = uar.role_id and rp.permission_id = p.id
          and rp.assembly_id is null),
      false);
$$;

revoke all on function permission_holders(uuid, text) from public, anon, authenticated;
grant execute on function permission_holders(uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- 1. The Counsellor role.
--    counselling.counsel = "members can choose me and chat with me". It does
--    NOT open the pastoral case files (counselling.read).
-- ---------------------------------------------------------------------------
insert into permission (key, module, action, is_sensitive, description)
values ('counselling.counsel', 'counselling', 'counsel', true,
        'Be listed as a counsellor and chat privately with members who choose you')
on conflict (key) do nothing;

insert into role (key, name, rank, is_system, is_assignable, description)
values ('counsellor', 'Counsellor', 65, false, true,
        'Listed in the counsellor directory; members can choose them for private chats')
on conflict (key) do nothing;

with grants(perm_key) as (
  values ('dashboard.view'), ('event.read'), ('prayer.read'), ('prayer.write'),
         ('document.read'), ('counselling.counsel')
)
insert into role_permission (role_id, permission_id, assembly_id, is_granted)
select r.id, p.id, null, true
from grants g
join role r on r.key = 'counsellor'
join permission p on p.key = g.perm_key
where not exists (
  select 1 from role_permission x
  where x.role_id = r.id and x.permission_id = p.id and x.assembly_id is null
);

-- ---------------------------------------------------------------------------
-- 2. Counsellor profiles — what members see in the directory.
-- ---------------------------------------------------------------------------
create table counsellor_profile (
  id            uuid primary key default gen_random_uuid(),
  assembly_id   uuid not null references assembly(id),
  app_user_id   uuid not null references app_user(id) on delete cascade,
  display_name  text not null check (char_length(display_name) between 2 and 80),
  title         text check (title is null or char_length(title) <= 60),
  expertise     text[] not null default '{}',
  bio           text check (bio is null or char_length(bio) <= 600),
  availability  text check (availability is null or char_length(availability) <= 160),
  is_accepting  boolean not null default true,
  is_listed     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (assembly_id, app_user_id)
);

create trigger trg_counsellor_profile_updated_at
  before update on counsellor_profile
  for each row execute function set_updated_at();

create trigger trg_counsellor_profile_audit
  after insert or update or delete on counsellor_profile
  for each row execute function log_activity();

-- Anyone in the assembly may read the directory. Writes go through the server.
alter table counsellor_profile enable row level security;
create policy counsellor_profile_read on counsellor_profile for select using (
  auth_is_super_admin() or assembly_id = auth_assembly_id()
);

-- ---------------------------------------------------------------------------
-- 3. Conversations.
--    Who STARTED a conversation lives in a separate table that only they can
--    read, so an anonymous member's identity never reaches the counsellor.
--    For named conversations the member chose to share their name (and,
--    optionally, phone), copied onto the conversation.
--
--    Deliberately NOT copied into activity_log: the generic audit trigger
--    stores whole rows, which would put names and messages in front of
--    anyone with audit.read.
-- ---------------------------------------------------------------------------
create table counselling_conversation (
  id                  uuid primary key default gen_random_uuid(),
  assembly_id         uuid not null references assembly(id),
  counsellor_user_id  uuid not null references app_user(id),
  is_anonymous        boolean not null,
  requester_label     text not null,          -- "Anonymous · K7Q2" or the member's name
  requester_member_id uuid references member(id),
  requester_phone     text,
  topic               text,
  status              text not null default 'open' check (status in ('open', 'closed')),
  last_message_at     timestamptz not null default now(),
  last_sender         text not null default 'member' check (last_sender in ('member', 'counsellor')),
  requester_read_at   timestamptz,
  counsellor_read_at  timestamptz,
  closed_at           timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint counselling_anonymous_hides_identity
    check (not is_anonymous or (requester_member_id is null and requester_phone is null))
);

create index counselling_conversation_counsellor
  on counselling_conversation (counsellor_user_id, last_message_at desc);

create trigger trg_counselling_conversation_updated_at
  before update on counselling_conversation
  for each row execute function set_updated_at();

create table counselling_conversation_owner (
  conversation_id uuid primary key references counselling_conversation(id) on delete cascade,
  app_user_id     uuid not null references app_user(id) on delete cascade,
  created_at      timestamptz not null default now()
);

create index counselling_conversation_owner_user
  on counselling_conversation_owner (app_user_id);

create table counselling_message (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references counselling_conversation(id) on delete cascade,
  sender          text not null check (sender in ('member', 'counsellor')),
  body            text not null check (char_length(body) between 1 and 4000),
  created_at      timestamptz not null default now()
);

create index counselling_message_conversation
  on counselling_message (conversation_id, created_at);

-- Only the two participants can read. No super-admin bypass on purpose.
-- A counsellor whose role is removed loses access straight away.
-- There are no write policies: every write goes through the server, which
-- checks who is speaking.
alter table counselling_conversation_owner enable row level security;
create policy counselling_owner_self on counselling_conversation_owner
  for select using (app_user_id = auth.uid());

alter table counselling_conversation enable row level security;
create policy counselling_conversation_participants on counselling_conversation
  for select using (
    (counsellor_user_id = auth.uid() and auth_has_permission('counselling.counsel'))
    or exists (
      select 1 from counselling_conversation_owner o
      where o.conversation_id = counselling_conversation.id
        and o.app_user_id = auth.uid()
    )
  );

alter table counselling_message enable row level security;
create policy counselling_message_participants on counselling_message
  for select using (
    exists (
      select 1 from counselling_conversation c
      where c.id = counselling_message.conversation_id
        and (
          (c.counsellor_user_id = auth.uid() and auth_has_permission('counselling.counsel'))
          or exists (
            select 1 from counselling_conversation_owner o
            where o.conversation_id = c.id and o.app_user_id = auth.uid()
          )
        )
    )
  );
