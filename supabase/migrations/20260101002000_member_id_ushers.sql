-- ============================================================================
-- BEAMS · Member ID cards, ushers, and the WhatsApp group link
-- Depends on: 10 (role, permission, role_permission, numbering_sequence,
--             assembly_setting), 20 (member), 15 (seed RBAC)
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Usher role — marks attendance at the door (QR scan or by name).
--    Deliberately NO member.read: ushers see a member's name, photo and number
--    only, through the attendance screens, never phones or addresses.
-- ---------------------------------------------------------------------------
insert into role (key, name, rank, is_system, is_assignable, description)
values ('usher', 'Usher', 75, false, true, 'Marks attendance at the door (QR card scan or by name)')
on conflict (key) do nothing;

with grants(perm_key) as (
  values ('dashboard.view'), ('event.read'), ('prayer.read'), ('prayer.write'),
         ('document.read'), ('attendance.read'), ('attendance.write')
)
insert into role_permission (role_id, permission_id, assembly_id, is_granted)
select r.id, p.id, null, true
from grants g
join role r on r.key = 'usher'
join permission p on p.key = g.perm_key
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 2. Membership numbers: BEA-000001, BEA-000002, … issued in order, once.
--    Members who already have a number keep it. Skips any number already in
--    use (e.g. imported from a spreadsheet), so it can never collide.
-- ---------------------------------------------------------------------------
create or replace function assign_member_no(p_member uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_assembly uuid;
  v_existing text;
  v_val      bigint;
  v_no       text;
begin
  select assembly_id, member_no
    into v_assembly, v_existing
  from member
  where id = p_member and deleted_at is null
  for update;

  if not found then return null; end if;
  if coalesce(trim(v_existing), '') <> '' then return v_existing; end if;

  loop
    insert into numbering_sequence (assembly_id, scope, prefix, next_value)
    values (v_assembly, 'member_no', 'BEA-', 2)
    on conflict (assembly_id, scope)
      do update set next_value = numbering_sequence.next_value + 1, updated_at = now()
    returning next_value - 1 into v_val;

    v_no := 'BEA-' || lpad(v_val::text, 6, '0');
    exit when not exists (
      select 1 from member where assembly_id = v_assembly and member_no = v_no
    );
  end loop;

  update member set member_no = v_no where id = p_member;
  return v_no;
end;
$$;

-- Only the server (service role) issues numbers.
revoke all on function assign_member_no(uuid) from public, anon, authenticated;
grant execute on function assign_member_no(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 3. The assembly's WhatsApp group (editable later in Settings).
-- ---------------------------------------------------------------------------
insert into assembly_setting (assembly_id, key, value)
select id, 'whatsapp_group_url', jsonb_build_object('url', 'https://chat.whatsapp.com/ApH7VjDP8GAIq9DZTkUAMK')
from assembly
where slug = 'berea-english'
on conflict (assembly_id, key) do nothing;
