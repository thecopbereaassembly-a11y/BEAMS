-- ============================================================================
-- BEAMS · Online giving (Paystack: MoMo on all networks + cards)
-- Depends on: 10, 20 (member), 70 (contribution, contribution_type, fund),
--             90 (RLS helpers), 95 (set_updated_at, log_activity)
--
-- One row per payment attempt. Created as 'pending' when the giver is sent to
-- Paystack; settled exactly once (by the return page or the webhook, whichever
-- comes first) into a contribution + receipt. `reference` is unique, so the
-- same payment can never be recorded twice.
-- ============================================================================

create table online_payment (
  id                   uuid primary key default gen_random_uuid(),
  assembly_id          uuid not null references assembly(id),
  provider             text not null default 'paystack',
  reference            text not null unique,
  app_user_id          uuid references app_user(id),
  member_id            uuid references member(id),
  contribution_type_id uuid not null references contribution_type(id),
  fund_id              uuid references fund(id),
  amount               numeric(14,2) not null check (amount > 0),
  currency             text not null default 'GHS',
  status               text not null default 'pending'
                       check (status in ('pending','success','failed','abandoned')),
  channel              text,          -- 'mobile_money' | 'card' | … as reported by Paystack
  payer_email          text,
  paid_at              timestamptz,
  contribution_id      uuid references contribution(id),
  provider_response    jsonb,         -- last verification payload, for reconciliation
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index online_payment_assembly on online_payment (assembly_id, created_at desc);
create index online_payment_user on online_payment (app_user_id, created_at desc);

create trigger trg_online_payment_updated_at
  before update on online_payment
  for each row execute function set_updated_at();

create trigger trg_online_payment_audit
  after insert or update or delete on online_payment
  for each row execute function log_activity();

-- Givers see their own payments; finance officers see the assembly's.
-- All writes go through the server (service role) after checks.
alter table online_payment enable row level security;
create policy online_payment_read on online_payment for select using (
  auth_is_super_admin()
  or app_user_id = auth.uid()
  or (assembly_id = auth_assembly_id() and auth_has_permission('finance.read'))
);
