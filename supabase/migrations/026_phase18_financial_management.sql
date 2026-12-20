-- CampusBite Migration 026: Phase 18 Business & Financial Management
-- Safe, additive, non-destructive migration.

-- 1. Commission Rules table (platform default + restaurant-specific)
create table if not exists public.commission_rules (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid references public.restaurants(id) on delete cascade,
  commission_percent numeric(5, 2) not null
    check (commission_percent >= 0 and commission_percent <= 50),
  effective_from timestamptz not null default now(),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_commission_rules_lookup
  on public.commission_rules(restaurant_id, is_active, effective_from desc);

-- Seed default 12% platform commission if none exists
insert into public.commission_rules (restaurant_id, commission_percent, effective_from, is_active)
select null, 12.00, now() - interval '365 days', true
where not exists (
  select 1 from public.commission_rules where restaurant_id is null and is_active = true
);

-- 2. Restaurant Settlements table
create table if not exists public.restaurant_settlements (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  gross_order_value numeric(12, 2) not null default 0,
  commission_deducted numeric(12, 2) not null default 0,
  restaurant_discount_share numeric(12, 2) not null default 0,
  refund_adjustments numeric(12, 2) not null default 0,
  net_payable numeric(12, 2) not null default 0,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'paid')),
  payment_mode_note text not null default 'Simulated Demo Settlement (No real bank payout)',
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  check (period_end >= period_start)
);

create index if not exists idx_settlements_rest_status
  on public.restaurant_settlements(restaurant_id, status, period_end desc);

-- 3. Auditable Financial Ledger table (idempotent via idempotency_key)
create table if not exists public.financial_ledger (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  restaurant_id uuid references public.restaurants(id) on delete set null,
  settlement_id uuid references public.restaurant_settlements(id) on delete set null,
  tx_type text not null
    check (tx_type in (
      'order_gross',
      'platform_commission',
      'delivery_fee',
      'platform_discount',
      'restaurant_discount',
      'refund_adjustment',
      'settlement_payout'
    )),
  amount numeric(12, 2) not null,
  funding_source text not null default 'student_simulated'
    check (funding_source in ('student_simulated', 'platform', 'restaurant', 'shared')),
  commission_rate_applied numeric(5, 2),
  is_simulated boolean not null default true,
  notes text not null default '',
  idempotency_key text unique,
  created_at timestamptz not null default now()
);

create index if not exists idx_financial_ledger_rest_date
  on public.financial_ledger(restaurant_id, created_at desc);

create index if not exists idx_financial_ledger_type_date
  on public.financial_ledger(tx_type, created_at desc);

alter table public.commission_rules enable row level security;
alter table public.restaurant_settlements enable row level security;
alter table public.financial_ledger enable row level security;

-- 4. Helper: resolve effective commission percent at order time
create or replace function public.get_effective_commission_percent(
  p_restaurant_id uuid,
  p_at timestamptz default now()
)
returns numeric
language sql
stable
set search_path = public
as $$
  select coalesce(
    (
      select cr.commission_percent
      from public.commission_rules cr
      where cr.restaurant_id = p_restaurant_id
        and cr.is_active = true
        and cr.effective_from <= p_at
      order by cr.effective_from desc, cr.created_at desc
      limit 1
    ),
    (
      select cr.commission_percent
      from public.commission_rules cr
      where cr.restaurant_id is null
        and cr.is_active = true
        and cr.effective_from <= p_at
      order by cr.effective_from desc, cr.created_at desc
      limit 1
    ),
    12.00
  );
$$;

-- 5. Idempotent Ledger Trigger on Orders (Insert + Cancellation Reconciliation)
create or replace function public.trg_orders_phase18_ledger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_comm_rate numeric(5, 2);
  v_gross numeric(12, 2);
  v_comm_amt numeric(12, 2);
begin
  if tg_op = 'INSERT' then
    v_comm_rate := public.get_effective_commission_percent(new.restaurant_id, new.created_at);
    v_gross := coalesce(new.original_amount, new.total_amount);
    v_comm_amt := round(greatest(0, v_gross - coalesce(new.delivery_fee, 0)) * (v_comm_rate / 100.0), 2);

    insert into public.financial_ledger (
      order_id, restaurant_id, tx_type, amount, funding_source,
      commission_rate_applied, is_simulated, notes, idempotency_key
    )
    values (
      new.id, new.restaurant_id, 'order_gross', v_gross, 'student_simulated',
      v_comm_rate, true, 'Order ' || new.pickup_code || ' gross value (simulated)',
      'gross:' || new.id::text
    )
    on conflict (idempotency_key) do nothing;

    insert into public.financial_ledger (
      order_id, restaurant_id, tx_type, amount, funding_source,
      commission_rate_applied, is_simulated, notes, idempotency_key
    )
    values (
      new.id, new.restaurant_id, 'platform_commission', v_comm_amt, 'restaurant',
      v_comm_rate, true, 'Commission ' || v_comm_rate::text || '% on ' || new.pickup_code,
      'comm:' || new.id::text
    )
    on conflict (idempotency_key) do nothing;

    if coalesce(new.delivery_fee, 0) > 0 then
      insert into public.financial_ledger (
        order_id, restaurant_id, tx_type, amount, funding_source,
        is_simulated, notes, idempotency_key
      )
      values (
        new.id, new.restaurant_id, 'delivery_fee', new.delivery_fee, 'student_simulated',
        true, 'Campus delivery fee on ' || new.pickup_code,
        'del_fee:' || new.id::text
      )
      on conflict (idempotency_key) do nothing;
    end if;

    if coalesce(new.platform_discount_share, 0) > 0 then
      insert into public.financial_ledger (
        order_id, restaurant_id, tx_type, amount, funding_source,
        is_simulated, notes, idempotency_key
      )
      values (
        new.id, new.restaurant_id, 'platform_discount', new.platform_discount_share, 'platform',
        true, 'Platform-funded discount on ' || new.pickup_code,
        'p_disc:' || new.id::text
      )
      on conflict (idempotency_key) do nothing;
    end if;

    if coalesce(new.restaurant_discount_share, 0) > 0 then
      insert into public.financial_ledger (
        order_id, restaurant_id, tx_type, amount, funding_source,
        is_simulated, notes, idempotency_key
      )
      values (
        new.id, new.restaurant_id, 'restaurant_discount', new.restaurant_discount_share, 'restaurant',
        true, 'Restaurant-funded discount on ' || new.pickup_code,
        'r_disc:' || new.id::text
      )
      on conflict (idempotency_key) do nothing;
    end if;

    return new;
  end if;

  if tg_op = 'UPDATE' and new.order_status = 'cancelled' and old.order_status <> 'cancelled' then
    insert into public.financial_ledger (
      order_id, restaurant_id, tx_type, amount, funding_source,
      is_simulated, notes, idempotency_key
    )
    values (
      new.id, new.restaurant_id, 'refund_adjustment', new.total_amount, 'student_simulated',
      true, 'Cancellation reconciliation for ' || new.pickup_code,
      'refund:' || new.id::text
    )
    on conflict (idempotency_key) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_orders_phase18_ledger on public.orders;
create trigger trg_orders_phase18_ledger
  after insert or update of order_status on public.orders
  for each row
  execute function public.trg_orders_phase18_ledger();

-- 6. Admin Financial Overview, Commissions & Settlements RPCs
create or replace function public.get_admin_financial_overview(
  p_start_date date default null,
  p_end_date date default null,
  p_restaurant_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_start date := coalesce(p_start_date, (current_date - interval '30 days')::date);
  v_end date := coalesce(p_end_date, current_date);
  v_gross numeric(12, 2) := 0;
  v_commission numeric(12, 2) := 0;
  v_delivery_rev numeric(12, 2) := 0;
  v_platform_disc numeric(12, 2) := 0;
  v_restaurant_disc numeric(12, 2) := 0;
  v_refunds numeric(12, 2) := 0;
  v_simulated_cash numeric(12, 2) := 0;
  v_restaurant_payable numeric(12, 2) := 0;
  v_settled_paid numeric(12, 2) := 0;
begin
  select
    coalesce(sum(coalesce(o.original_amount, o.total_amount)), 0),
    coalesce(sum(round(greatest(0, coalesce(o.original_amount, o.total_amount) - coalesce(o.delivery_fee, 0)) * (public.get_effective_commission_percent(o.restaurant_id, o.created_at) / 100.0), 2)) filter (where o.order_status <> 'cancelled'), 0),
    coalesce(sum(coalesce(o.delivery_fee, 0)) filter (where o.order_status <> 'cancelled'), 0),
    coalesce(sum(coalesce(o.platform_discount_share, 0)) filter (where o.order_status <> 'cancelled'), 0),
    coalesce(sum(coalesce(o.restaurant_discount_share, 0)) filter (where o.order_status <> 'cancelled'), 0),
    coalesce(sum(o.total_amount) filter (where o.order_status = 'cancelled'), 0),
    coalesce(sum(o.total_amount) filter (where o.order_status <> 'cancelled' and o.payment_status = 'paid'), 0)
  into
    v_gross, v_commission, v_delivery_rev, v_platform_disc, v_restaurant_disc, v_refunds, v_simulated_cash
  from public.orders o
  where o.created_at::date between v_start and v_end
    and (p_restaurant_id is null or o.restaurant_id = p_restaurant_id);

  v_restaurant_payable := greatest(0, round((v_gross - v_refunds) - v_delivery_rev - v_commission - v_restaurant_disc, 2));

  select coalesce(sum(net_payable), 0)
  into v_settled_paid
  from public.restaurant_settlements
  where status = 'paid'
    and (p_restaurant_id is null or restaurant_id = p_restaurant_id);

  return jsonb_build_object(
    'period', jsonb_build_object('start_date', v_start, 'end_date', v_end),
    'summary', jsonb_build_object(
      'gross_order_value', v_gross,
      'platform_commission', v_commission,
      'delivery_revenue', v_delivery_rev,
      'platform_funded_discounts', v_platform_disc,
      'restaurant_funded_discounts', v_restaurant_disc,
      'refund_totals', v_refunds,
      'simulated_payments_received', v_simulated_cash,
      'actual_real_cash_received', 0,
      'restaurant_payable_total', v_restaurant_payable,
      'outstanding_settlement_amount', greatest(0, round(v_restaurant_payable - v_settled_paid, 2))
    ),
    'commission_rules', coalesce((
      select jsonb_agg(to_jsonb(cr))
      from (
        select
          c.id, c.restaurant_id,
          coalesce(r.name, 'Platform Default') as restaurant_name,
          c.commission_percent, c.effective_from, c.is_active, c.created_at
        from public.commission_rules c
        left join public.restaurants r on r.id = c.restaurant_id
        order by c.restaurant_id is null desc, c.effective_from desc
        limit 30
      ) cr
    ), '[]'::jsonb),
    'settlements', coalesce((
      select jsonb_agg(to_jsonb(s))
      from (
        select st.*, r.name as restaurant_name
        from public.restaurant_settlements st
        join public.restaurants r on r.id = st.restaurant_id
        order by st.created_at desc
        limit 30
      ) s
    ), '[]'::jsonb),
    'ledger', coalesce((
      select jsonb_agg(to_jsonb(l))
      from (
        select fl.*, r.name as restaurant_name
        from public.financial_ledger fl
        left join public.restaurants r on r.id = fl.restaurant_id
        where fl.created_at::date between v_start and v_end
          and (p_restaurant_id is null or fl.restaurant_id = p_restaurant_id)
        order by fl.created_at desc
        limit 50
      ) l
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.upsert_commission_rule(
  p_admin_id uuid,
  p_restaurant_id uuid default null,
  p_commission_percent numeric default 12.00,
  p_effective_from timestamptz default now()
)
returns public.commission_rules
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.commission_rules%rowtype;
begin
  if p_commission_percent < 0 or p_commission_percent > 50 then
    raise exception 'Commission percent must be between 0 and 50.';
  end if;

  insert into public.commission_rules (
    restaurant_id, commission_percent, effective_from, is_active, created_by
  )
  values (
    p_restaurant_id,
    round(p_commission_percent, 2),
    coalesce(p_effective_from, now()),
    true,
    p_admin_id
  )
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.create_restaurant_settlement(
  p_admin_id uuid,
  p_restaurant_id uuid,
  p_period_start date,
  p_period_end date
)
returns public.restaurant_settlements
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gross numeric(12, 2) := 0;
  v_comm numeric(12, 2) := 0;
  v_disc numeric(12, 2) := 0;
  v_refund numeric(12, 2) := 0;
  v_del numeric(12, 2) := 0;
  v_net numeric(12, 2) := 0;
  v_row public.restaurant_settlements%rowtype;
begin
  if p_period_end < p_period_start then
    raise exception 'Period end must be on or after period start.';
  end if;

  select
    coalesce(sum(coalesce(o.original_amount, o.total_amount)), 0),
    coalesce(sum(round(greatest(0, coalesce(o.original_amount, o.total_amount) - coalesce(o.delivery_fee, 0)) * (public.get_effective_commission_percent(o.restaurant_id, o.created_at) / 100.0), 2)) filter (where o.order_status <> 'cancelled'), 0),
    coalesce(sum(coalesce(o.restaurant_discount_share, 0)) filter (where o.order_status <> 'cancelled'), 0),
    coalesce(sum(o.total_amount) filter (where o.order_status = 'cancelled'), 0),
    coalesce(sum(coalesce(o.delivery_fee, 0)) filter (where o.order_status <> 'cancelled'), 0)
  into v_gross, v_comm, v_disc, v_refund, v_del
  from public.orders o
  where o.restaurant_id = p_restaurant_id
    and o.created_at::date between p_period_start and p_period_end;

  v_net := greatest(0, round((v_gross - v_refund) - v_del - v_comm - v_disc, 2));

  insert into public.restaurant_settlements (
    restaurant_id, period_start, period_end,
    gross_order_value, commission_deducted, restaurant_discount_share,
    refund_adjustments, net_payable, status, approved_by
  )
  values (
    p_restaurant_id, p_period_start, p_period_end,
    v_gross, v_comm, v_disc,
    v_refund, v_net, 'pending', p_admin_id
  )
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.update_settlement_status(
  p_admin_id uuid,
  p_settlement_id uuid,
  p_next_status text
)
returns public.restaurant_settlements
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cur public.restaurant_settlements%rowtype;
  v_updated public.restaurant_settlements%rowtype;
begin
  select * into v_cur from public.restaurant_settlements where id = p_settlement_id for update;
  if not found then
    raise exception 'Settlement not found.';
  end if;

  if p_next_status = 'approved' and v_cur.status <> 'pending' then
    raise exception 'Only pending settlements can be approved.';
  end if;
  if p_next_status = 'paid' and v_cur.status <> 'approved' then
    raise exception 'Only approved settlements can be marked paid.';
  end if;

  update public.restaurant_settlements
  set
    status = p_next_status,
    approved_by = case when p_next_status = 'approved' then p_admin_id else approved_by end,
    approved_at = case when p_next_status = 'approved' then now() else approved_at end,
    paid_at = case when p_next_status = 'paid' then now() else paid_at end
  where id = p_settlement_id
  returning * into v_updated;

  if p_next_status = 'paid' then
    insert into public.financial_ledger (
      restaurant_id, settlement_id, tx_type, amount, funding_source,
      is_simulated, notes, idempotency_key
    )
    values (
      v_updated.restaurant_id, v_updated.id, 'settlement_payout', v_updated.net_payable, 'platform',
      true, 'Simulated settlement payout (' || v_updated.period_start::text || ' to ' || v_updated.period_end::text || ')',
      'settle:' || v_updated.id::text
    )
    on conflict (idempotency_key) do nothing;
  end if;

  return v_updated;
end;
$$;

grant execute on function public.get_effective_commission_percent(uuid, timestamptz) to anon, authenticated;
grant execute on function public.get_admin_financial_overview(date, date, uuid) to anon, authenticated;
grant execute on function public.upsert_commission_rule(uuid, uuid, numeric, timestamptz) to anon, authenticated;
grant execute on function public.create_restaurant_settlement(uuid, uuid, date, date) to anon, authenticated;
grant execute on function public.update_settlement_status(uuid, uuid, text) to anon, authenticated;
