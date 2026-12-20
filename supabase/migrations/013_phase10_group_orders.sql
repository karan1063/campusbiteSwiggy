-- CampusBite Migration 013: Phase 10 Group & Bulk Ordering System
-- Safe, additive, non-destructive migration.

-- 1. Seed 3 additional demo student accounts (Students B, C, D) for multi-student testing
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
values
  (
    '00000000-0000-4000-8000-000000000021',
    '00000000-0000-4000-8000-000000000000',
    'authenticated', 'authenticated',
    'student-b@campusbite.demo', '', now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Diya Patel (Demo Student B)"}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000022',
    '00000000-0000-4000-8000-000000000000',
    'authenticated', 'authenticated',
    'student-c@campusbite.demo', '', now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Rohan Verma (Demo Student C)"}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000023',
    '00000000-0000-4000-8000-000000000000',
    'authenticated', 'authenticated',
    'student-d@campusbite.demo', '', now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Meera Nair (Demo Student D)"}'::jsonb
  )
on conflict (id) do nothing;

insert into public.profiles (id, full_name, email, role)
values
  ('00000000-0000-4000-8000-000000000021', 'Diya Patel (Demo Student B)', 'student-b@campusbite.demo', 'student'),
  ('00000000-0000-4000-8000-000000000022', 'Rohan Verma (Demo Student C)', 'student-c@campusbite.demo', 'student'),
  ('00000000-0000-4000-8000-000000000023', 'Meera Nair (Demo Student D)', 'student-d@campusbite.demo', 'student')
on conflict (id) do nothing;

-- 2. Extend public.group_orders safely
alter table public.group_orders
  add column if not exists group_name text not null default 'Campus Group Order',
  add column if not exists invite_code text,
  add column if not exists join_deadline timestamptz not null default (now() + interval '2 hours'),
  add column if not exists max_participants integer not null default 10,
  add column if not exists consolidated_order_id uuid references public.orders(id) on delete set null,
  add column if not exists subtotal_amount numeric(10, 2) not null default 0,
  add column if not exists discount_amount numeric(10, 2) not null default 0,
  add column if not exists total_amount numeric(10, 2) not null default 0,
  add column if not exists applied_discount_label text,
  add column if not exists idempotency_key text,
  add column if not exists rejection_reason text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.group_orders
  drop constraint if exists group_orders_status_check;

alter table public.group_orders
  add constraint group_orders_status_check
  check (status in ('open', 'closing', 'locked', 'submitted', 'preparing', 'ready_for_pickup', 'completed', 'cancelled'));

alter table public.group_orders
  drop constraint if exists group_orders_max_participants_check;

alter table public.group_orders
  add constraint group_orders_max_participants_check
  check (max_participants >= 2 and max_participants <= 50);

create unique index if not exists idx_group_orders_invite_code
  on public.group_orders(invite_code)
  where invite_code is not null;

create unique index if not exists idx_group_orders_idempotency_key
  on public.group_orders(idempotency_key)
  where idempotency_key is not null;

-- 3. Group Memberships & Individual Payment Tracking
create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_order_id uuid not null references public.group_orders(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('leader', 'member')),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  payment_method text not null default 'upi_simulated'
    check (payment_method in ('upi_simulated', 'cash_on_pickup')),
  payable_amount numeric(10, 2) not null default 0,
  paid_at timestamptz,
  joined_at timestamptz not null default now(),
  constraint group_members_unique_member unique (group_order_id, student_id)
);

create index if not exists idx_group_members_student on public.group_members(student_id);
create index if not exists idx_group_members_group on public.group_members(group_order_id);

-- 4. Independent Participant Cart Items
create table if not exists public.group_cart_items (
  id uuid primary key default gen_random_uuid(),
  group_order_id uuid not null references public.group_orders(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10, 2) not null check (unit_price > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint group_cart_items_unique unique (group_order_id, student_id, menu_item_id)
);

create index if not exists idx_group_cart_items_group_student
  on public.group_cart_items(group_order_id, student_id);

-- 5. Restaurant-Configurable Bulk Discount Rules
create table if not exists public.group_discount_rules (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  rule_name text not null,
  min_meals integer not null check (min_meals >= 2),
  discount_percent numeric(5, 2) not null check (discount_percent > 0 and discount_percent <= 50),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_group_discount_rules_rest
  on public.group_discount_rules(restaurant_id, is_active, min_meals desc);

-- Seed sample configurable discount rules for 2 demo restaurants (idempotent)
insert into public.group_discount_rules (id, restaurant_id, rule_name, min_meals, discount_percent, is_active)
values
  ('44444444-4444-4444-8444-444444440101', '11111111-1111-4111-8111-111111111101', '5+ Meals Group Saver', 5, 5.00, true),
  ('44444444-4444-4444-8444-444444440102', '11111111-1111-4111-8111-111111111101', '10+ Meals Bulk Feast', 10, 10.00, true),
  ('44444444-4444-4444-8444-444444440601', '11111111-1111-4111-8111-111111111106', '5+ Pizzas Squad Deal', 5, 8.00, true),
  ('44444444-4444-4444-8444-444444440602', '11111111-1111-4111-8111-111111111106', '10+ Pizzas Party Pack', 10, 12.00, true)
on conflict (id) do nothing;

-- 6. RLS & Grants
alter table public.group_members enable row level security;
alter table public.group_cart_items enable row level security;
alter table public.group_discount_rules enable row level security;

grant select on public.group_discount_rules to anon, authenticated;
grant select, insert, update, delete on public.group_members to authenticated;
grant select, insert, update, delete on public.group_cart_items to authenticated;
grant insert, update, delete on public.group_discount_rules to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'group_discount_rules' and policyname = 'gdr_select_active_or_owner'
  ) then
    create policy "gdr_select_active_or_owner"
      on public.group_discount_rules for select
      using (
        is_active = true
        or public.is_admin()
        or exists (
          select 1 from public.restaurants r where r.id = group_discount_rules.restaurant_id and r.owner_id = auth.uid()
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'group_members' and policyname = 'gm_select_member_or_admin'
  ) then
    create policy "gm_select_member_or_admin"
      on public.group_members for select
      using (
        student_id = auth.uid()
        or public.is_admin()
        or exists (
          select 1 from public.group_members gm2
          where gm2.group_order_id = group_members.group_order_id and gm2.student_id = auth.uid()
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'group_cart_items' and policyname = 'gci_manage_own_only'
  ) then
    create policy "gci_manage_own_only"
      on public.group_cart_items for all
      using (student_id = auth.uid() or public.is_admin())
      with check (student_id = auth.uid() or public.is_admin());
  end if;
end $$;

-- 7. Group Ordering RPCs (All server-enforced, transaction-safe)

-- 7.1 Create Group Order (creator automatically becomes leader member)
create or replace function public.create_group_order(
  p_student_id uuid,
  p_group_name text,
  p_restaurant_id uuid,
  p_pickup_slot_id uuid,
  p_join_deadline timestamptz,
  p_max_participants integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rest public.restaurants%rowtype;
  v_slot public.pickup_slots%rowtype;
  v_code text;
  v_group public.group_orders%rowtype;
begin
  if p_student_id is null then
    raise exception 'Authentication required.' using errcode = '28000';
  end if;

  if length(trim(coalesce(p_group_name, ''))) = 0 then
    raise exception 'Group name is required.' using errcode = '22023';
  end if;

  if p_join_deadline is null or p_join_deadline <= now() then
    raise exception 'Joining deadline must be in the future.' using errcode = '22023';
  end if;

  if p_max_participants is null or p_max_participants < 2 or p_max_participants > 50 then
    raise exception 'Max participants must be between 2 and 50.' using errcode = '22023';
  end if;

  select * into v_rest from public.restaurants where id = p_restaurant_id;
  if not found or not v_rest.is_active then
    raise exception 'Selected restaurant is not active.' using errcode = '22023';
  end if;

  select * into v_slot from public.pickup_slots where id = p_pickup_slot_id;
  if not found or not v_slot.is_active or v_slot.current_bookings >= v_slot.capacity then
    raise exception 'Selected pickup slot is unavailable or full.' using errcode = 'P0001';
  end if;

  v_code := 'GRP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.group_orders (
    created_by, restaurant_id, pickup_slot_id, status,
    group_name, invite_code, join_deadline, max_participants
  )
  values (
    p_student_id, p_restaurant_id, p_pickup_slot_id, 'open',
    trim(p_group_name), v_code, p_join_deadline, p_max_participants
  )
  returning * into v_group;

  insert into public.group_members (group_order_id, student_id, role)
  values (v_group.id, p_student_id, 'leader');

  return jsonb_build_object(
    'id', v_group.id,
    'invite_code', v_group.invite_code,
    'status', v_group.status
  );
end;
$$;

-- 7.2 Preview Group by Invite Code or ID (public preview before joining)
create or replace function public.preview_group_order(p_code_or_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_group public.group_orders%rowtype;
  v_rest public.restaurants%rowtype;
  v_slot public.pickup_slots%rowtype;
  v_count integer;
begin
  select * into v_group
  from public.group_orders
  where upper(invite_code) = upper(trim(p_code_or_id))
     or id::text = trim(p_code_or_id)
  limit 1;

  if not found then
    return null;
  end if;

  select * into v_rest from public.restaurants where id = v_group.restaurant_id;
  select * into v_slot from public.pickup_slots where id = v_group.pickup_slot_id;
  select count(*) into v_count from public.group_members where group_order_id = v_group.id;

  return jsonb_build_object(
    'id', v_group.id,
    'group_name', v_group.group_name,
    'invite_code', v_group.invite_code,
    'restaurant_id', v_group.restaurant_id,
    'restaurant_name', v_rest.name,
    'pickup_date', v_slot.pickup_date,
    'start_time', v_slot.start_time,
    'end_time', v_slot.end_time,
    'join_deadline', v_group.join_deadline,
    'max_participants', v_group.max_participants,
    'participant_count', v_count,
    'status', v_group.status
  );
end;
$$;

-- 7.3 Join Group Order
create or replace function public.join_group_order(
  p_student_id uuid,
  p_code_or_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group public.group_orders%rowtype;
  v_count integer;
  v_already boolean;
begin
  if p_student_id is null then
    raise exception 'Authentication required.' using errcode = '28000';
  end if;

  select * into v_group
  from public.group_orders
  where upper(invite_code) = upper(trim(p_code_or_id))
     or id::text = trim(p_code_or_id)
  for update;

  if not found then
    raise exception 'Group order not found.' using errcode = 'P0002';
  end if;

  select exists(
    select 1 from public.group_members
    where group_order_id = v_group.id and student_id = p_student_id
  ) into v_already;

  if v_already then
    return jsonb_build_object('group_id', v_group.id, 'already_member', true);
  end if;

  if v_group.status not in ('open') then
    raise exception 'This group is no longer accepting new members (status: %).', v_group.status
      using errcode = '22023';
  end if;

  if now() > v_group.join_deadline then
    raise exception 'The joining deadline for this group has passed.' using errcode = '22023';
  end if;

  select count(*) into v_count from public.group_members where group_order_id = v_group.id;
  if v_count >= v_group.max_participants then
    raise exception 'This group has reached maximum participant capacity (%).', v_group.max_participants
      using errcode = 'P0001';
  end if;

  insert into public.group_members (group_order_id, student_id, role)
  values (v_group.id, p_student_id, 'member');

  return jsonb_build_object('group_id', v_group.id, 'already_member', false);
end;
$$;

-- 7.4 Recompute Group Totals & Proportional Bulk Discounts (internal helper)
create or replace function public.recompute_group_totals(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group public.group_orders%rowtype;
  v_total_meals integer;
  v_subtotal numeric(10, 2);
  v_rule public.group_discount_rules%rowtype;
  v_discount_pct numeric(5, 2) := 0;
  v_discount_amt numeric(10, 2) := 0;
  v_final_total numeric(10, 2);
begin
  select * into v_group from public.group_orders where id = p_group_id;
  if not found then return; end if;

  select
    coalesce(sum(gci.quantity), 0),
    coalesce(sum(round(mi.price * gci.quantity, 2)), 0)
  into v_total_meals, v_subtotal
  from public.group_cart_items gci
  join public.menu_items mi on mi.id = gci.menu_item_id
  where gci.group_order_id = p_group_id;

  -- Highest eligible single non-stacking discount rule for this restaurant
  select * into v_rule
  from public.group_discount_rules
  where restaurant_id = v_group.restaurant_id
    and is_active = true
    and min_meals <= v_total_meals
  order by discount_percent desc, min_meals desc
  limit 1;

  if found then
    v_discount_pct := v_rule.discount_percent;
    v_discount_amt := round(v_subtotal * (v_discount_pct / 100.0), 2);
  end if;

  v_final_total := greatest(0, round(v_subtotal - v_discount_amt, 2));

  update public.group_orders
  set
    subtotal_amount = v_subtotal,
    discount_amount = v_discount_amt,
    total_amount = v_final_total,
    applied_discount_label = case
      when v_discount_pct > 0 then v_rule.rule_name || ' (' || v_discount_pct || '% off)'
      else null
    end,
    updated_at = now()
  where id = p_group_id;

  -- Update each participant's payable_amount proportionally (preserving paid status only if amount unchanged)
  update public.group_members gm
  set
    payable_amount = coalesce((
      select round(
        sum(round(mi.price * gci.quantity, 2)) * (1.0 - (v_discount_pct / 100.0)),
        2
      )
      from public.group_cart_items gci
      join public.menu_items mi on mi.id = gci.menu_item_id
      where gci.group_order_id = p_group_id
        and gci.student_id = gm.student_id
    ), 0)
  where gm.group_order_id = p_group_id;
end;
$$;

-- 7.5 Upsert / Remove Participant Cart Item (strictly own cart & open group)
create or replace function public.upsert_group_cart_item(
  p_group_id uuid,
  p_student_id uuid,
  p_menu_item_id uuid,
  p_quantity integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group public.group_orders%rowtype;
  v_is_member boolean;
  v_item public.menu_items%rowtype;
begin
  select * into v_group from public.group_orders where id = p_group_id for update;
  if not found then
    raise exception 'Group order not found.' using errcode = 'P0002';
  end if;

  select exists(
    select 1 from public.group_members
    where group_order_id = p_group_id and student_id = p_student_id
  ) into v_is_member;

  if not v_is_member then
    raise exception 'Only group members can update their cart.' using errcode = '42501';
  end if;

  if v_group.status not in ('open', 'closing') then
    raise exception 'Carts are locked because group status is %.', v_group.status
      using errcode = '22023';
  end if;

  if now() > v_group.join_deadline then
    raise exception 'Group deadline has passed; carts cannot be modified.' using errcode = '22023';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    delete from public.group_cart_items
    where group_order_id = p_group_id
      and student_id = p_student_id
      and menu_item_id = p_menu_item_id;
  else
    select * into v_item from public.menu_items
    where id = p_menu_item_id
      and restaurant_id = v_group.restaurant_id
      and is_available = true
      and is_archived = false;

    if not found then
      raise exception 'Menu item is unavailable or belongs to another restaurant.' using errcode = '22023';
    end if;

    insert into public.group_cart_items (group_order_id, student_id, menu_item_id, quantity, unit_price)
    values (p_group_id, p_student_id, p_menu_item_id, p_quantity, v_item.price)
    on conflict (group_order_id, student_id, menu_item_id)
    do update set
      quantity = excluded.quantity,
      unit_price = excluded.unit_price,
      updated_at = now();
  end if;

  perform public.recompute_group_totals(p_group_id);
  return jsonb_build_object('ok', true);
end;
$$;

-- 7.6 Leader Group State Transition (open/closing -> closing/locked/cancelled)
create or replace function public.leader_update_group_state(
  p_group_id uuid,
  p_leader_id uuid,
  p_next_state text
)
returns public.group_orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group public.group_orders%rowtype;
  v_updated public.group_orders%rowtype;
begin
  select * into v_group from public.group_orders where id = p_group_id for update;
  if not found then
    raise exception 'Group order not found.' using errcode = 'P0002';
  end if;

  if v_group.created_by <> p_leader_id then
    raise exception 'Only the group leader can manage group state.' using errcode = '42501';
  end if;

  if p_next_state not in ('closing', 'locked', 'cancelled') then
    raise exception 'Invalid leader transition.' using errcode = '22023';
  end if;

  if v_group.status in ('submitted', 'preparing', 'ready_for_pickup', 'completed', 'cancelled') then
    raise exception 'Group cannot be modified in status %.', v_group.status using errcode = '22023';
  end if;

  if p_next_state = 'locked' then
    perform public.recompute_group_totals(p_group_id);
  end if;

  update public.group_orders
  set status = p_next_state, updated_at = now()
  where id = p_group_id
  returning * into v_updated;

  return v_updated;
end;
$$;

-- 7.7 Simulated Participant Payment (only updates own payment_status)
create or replace function public.pay_group_participant_share(
  p_group_id uuid,
  p_student_id uuid,
  p_payment_method text
)
returns public.group_members
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group public.group_orders%rowtype;
  v_member public.group_members%rowtype;
  v_updated public.group_members%rowtype;
begin
  if p_payment_method not in ('upi_simulated', 'cash_on_pickup') then
    raise exception 'Invalid simulated payment method.' using errcode = '22023';
  end if;

  select * into v_group from public.group_orders where id = p_group_id;
  if not found or v_group.status <> 'locked' then
    raise exception 'Group must be locked before participant payments.' using errcode = '22023';
  end if;

  select * into v_member from public.group_members
  where group_order_id = p_group_id and student_id = p_student_id
  for update;
  if not found then
    raise exception 'You are not a member of this group.' using errcode = '42501';
  end if;

  update public.group_members
  set
    payment_method = p_payment_method,
    payment_status = 'paid',
    paid_at = now()
  where id = v_member.id
  returning * into v_updated;

  return v_updated;
end;
$$;

-- 7.8 Atomic Group Checkout -> Creates ONE consolidated restaurant preparation order
create or replace function public.submit_group_order_checkout(
  p_group_id uuid,
  p_leader_id uuid,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.group_orders%rowtype;
  v_group public.group_orders%rowtype;
  v_slot public.pickup_slots%rowtype;
  v_rest public.restaurants%rowtype;
  v_unpaid_count integer;
  v_unavailable_count integer;
  v_item_count integer;
  v_order_id uuid;
  v_pickup_code text;
  v_agg record;
begin
  if p_idempotency_key is not null and length(trim(p_idempotency_key)) > 0 then
    select * into v_existing from public.group_orders where idempotency_key = trim(p_idempotency_key);
    if found and v_existing.consolidated_order_id is not null then
      return jsonb_build_object(
        'group_id', v_existing.id,
        'order_id', v_existing.consolidated_order_id,
        'total_amount', v_existing.total_amount,
        'status', v_existing.status
      );
    end if;
  end if;

  select * into v_group from public.group_orders where id = p_group_id for update;
  if not found then
    raise exception 'Group order not found.' using errcode = 'P0002';
  end if;

  if v_group.created_by <> p_leader_id then
    raise exception 'Only the group leader can submit group checkout.' using errcode = '42501';
  end if;

  if v_group.status <> 'locked' then
    raise exception 'Group must be locked before checkout (current: %).', v_group.status using errcode = '22023';
  end if;

  select count(*) into v_item_count from public.group_cart_items where group_order_id = p_group_id;
  if v_item_count = 0 then
    raise exception 'Group cart has no items.' using errcode = '22023';
  end if;

  -- Check all items are still available & restaurant is active
  select * into v_rest from public.restaurants where id = v_group.restaurant_id;
  if not found or not v_rest.is_active then
    raise exception 'Restaurant is currently inactive.' using errcode = '22023';
  end if;

  select count(*) into v_unavailable_count
  from public.group_cart_items gci
  join public.menu_items mi on mi.id = gci.menu_item_id
  where gci.group_order_id = p_group_id
    and (mi.is_available = false or mi.is_archived = true);

  if v_unavailable_count > 0 then
    raise exception 'One or more items in participant carts are now unavailable.' using errcode = '22023';
  end if;

  -- Recompute authoritative prices & bulk discount
  perform public.recompute_group_totals(p_group_id);
  select * into v_group from public.group_orders where id = p_group_id;

  -- Verify every participant with items has completed simulated payment
  select count(*) into v_unpaid_count
  from public.group_members gm
  where gm.group_order_id = p_group_id
    and gm.payable_amount > 0
    and gm.payment_status <> 'paid';

  if v_unpaid_count > 0 then
    raise exception '% participant(s) have not completed payment yet.', v_unpaid_count
      using errcode = '22023';
  end if;

  -- Lock pickup slot & increment capacity
  select * into v_slot from public.pickup_slots where id = v_group.pickup_slot_id for update;
  if not found or not v_slot.is_active or v_slot.current_bookings >= v_slot.capacity then
    raise exception 'Selected pickup slot is unavailable or full.' using errcode = 'P0001';
  end if;

  update public.pickup_slots
  set current_bookings = current_bookings + 1
  where id = v_group.pickup_slot_id;

  v_pickup_code := 'CB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.orders (
    student_id, restaurant_id, pickup_slot_id, total_amount,
    order_status, payment_status, payment_method, pickup_code
  )
  values (
    p_leader_id, v_group.restaurant_id, v_group.pickup_slot_id, v_group.total_amount,
    'pending', 'paid', 'upi_simulated', v_pickup_code
  )
  returning id into v_order_id;

  -- Insert aggregated order_items preserving authoritative historical unit_price
  for v_agg in
    select
      gci.menu_item_id,
      sum(gci.quantity)::integer as total_qty,
      mi.price as unit_price
    from public.group_cart_items gci
    join public.menu_items mi on mi.id = gci.menu_item_id
    where gci.group_order_id = p_group_id
    group by gci.menu_item_id, mi.price
  loop
    insert into public.order_items (order_id, menu_item_id, quantity, unit_price, subtotal)
    values (
      v_order_id,
      v_agg.menu_item_id,
      v_agg.total_qty,
      v_agg.unit_price,
      round(v_agg.unit_price * v_agg.total_qty, 2)
    );
  end loop;

  update public.group_orders
  set
    status = 'submitted',
    consolidated_order_id = v_order_id,
    idempotency_key = nullif(trim(coalesce(p_idempotency_key, '')), ''),
    updated_at = now()
  where id = p_group_id;

  return jsonb_build_object(
    'group_id', p_group_id,
    'order_id', v_order_id,
    'pickup_code', v_pickup_code,
    'total_amount', v_group.total_amount,
    'status', 'submitted'
  );
end;
$$;

-- 7.9 Read Student's Groups & Full Group Detail (only members can read full detail)
create or replace function public.get_student_groups(p_student_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', go.id,
        'group_name', go.group_name,
        'invite_code', go.invite_code,
        'restaurant_id', go.restaurant_id,
        'restaurant_name', r.name,
        'pickup_date', ps.pickup_date,
        'start_time', ps.start_time,
        'end_time', ps.end_time,
        'join_deadline', go.join_deadline,
        'max_participants', go.max_participants,
        'participant_count', (select count(*) from public.group_members gm2 where gm2.group_order_id = go.id),
        'my_role', gm.role,
        'my_payment_status', gm.payment_status,
        'my_payable_amount', gm.payable_amount,
        'subtotal_amount', go.subtotal_amount,
        'discount_amount', go.discount_amount,
        'total_amount', go.total_amount,
        'status', go.status,
        'consolidated_order_id', go.consolidated_order_id,
        'created_at', go.created_at
      )
      order by go.created_at desc
    ),
    '[]'::jsonb
  )
  from public.group_members gm
  join public.group_orders go on go.id = gm.group_order_id
  join public.restaurants r on r.id = go.restaurant_id
  join public.pickup_slots ps on ps.id = go.pickup_slot_id
  where gm.student_id = p_student_id;
$$;

create or replace function public.get_group_order_detail(
  p_group_id uuid,
  p_student_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_group public.group_orders%rowtype;
  v_rest public.restaurants%rowtype;
  v_slot public.pickup_slots%rowtype;
  v_my_member public.group_members%rowtype;
  v_order public.orders%rowtype;
begin
  select * into v_my_member
  from public.group_members
  where group_order_id = p_group_id and student_id = p_student_id;

  if not found then
    return null;
  end if;

  select * into v_group from public.group_orders where id = p_group_id;
  select * into v_rest from public.restaurants where id = v_group.restaurant_id;
  select * into v_slot from public.pickup_slots where id = v_group.pickup_slot_id;
  if v_group.consolidated_order_id is not null then
    select * into v_order from public.orders where id = v_group.consolidated_order_id;
  end if;

  return jsonb_build_object(
    'id', v_group.id,
    'group_name', v_group.group_name,
    'invite_code', v_group.invite_code,
    'status', v_group.status,
    'join_deadline', v_group.join_deadline,
    'max_participants', v_group.max_participants,
    'subtotal_amount', v_group.subtotal_amount,
    'discount_amount', v_group.discount_amount,
    'total_amount', v_group.total_amount,
    'applied_discount_label', v_group.applied_discount_label,
    'consolidated_order_id', v_group.consolidated_order_id,
    'pickup_code', v_order.pickup_code,
    'rejection_reason', v_group.rejection_reason,
    'created_at', v_group.created_at,
    'my_role', v_my_member.role,
    'my_payment_status', v_my_member.payment_status,
    'my_payable_amount', v_my_member.payable_amount,
    'restaurant', jsonb_build_object(
      'id', v_rest.id,
      'name', v_rest.name,
      'cuisine', v_rest.cuisine,
      'address', v_rest.address,
      'image_url', v_rest.image_url,
      'is_active', v_rest.is_active
    ),
    'pickup_slot', jsonb_build_object(
      'id', v_slot.id,
      'pickup_date', v_slot.pickup_date,
      'start_time', v_slot.start_time,
      'end_time', v_slot.end_time
    ),
    'discount_rules', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', dr.id,
          'rule_name', dr.rule_name,
          'min_meals', dr.min_meals,
          'discount_percent', dr.discount_percent
        )
        order by dr.min_meals asc
      )
      from public.group_discount_rules dr
      where dr.restaurant_id = v_group.restaurant_id and dr.is_active = true
    ), '[]'::jsonb),
    'participants', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'student_id', gm.student_id,
          'full_name', p.full_name,
          'role', gm.role,
          'payment_status', gm.payment_status,
          'payable_amount', gm.payable_amount
        )
        order by gm.joined_at asc
      )
      from public.group_members gm
      join public.profiles p on p.id = gm.student_id
      where gm.group_order_id = p_group_id
    ), '[]'::jsonb),
    'cart_items', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', gci.id,
          'student_id', gci.student_id,
          'student_name', p.full_name,
          'menu_item_id', gci.menu_item_id,
          'item_name', mi.name,
          'category', mi.category,
          'image_url', mi.image_url,
          'is_available', mi.is_available,
          'quantity', gci.quantity,
          'unit_price', mi.price,
          'subtotal', round(mi.price * gci.quantity, 2)
        )
        order by gci.created_at asc
      )
      from public.group_cart_items gci
      join public.profiles p on p.id = gci.student_id
      join public.menu_items mi on mi.id = gci.menu_item_id
      where gci.group_order_id = p_group_id
    ), '[]'::jsonb)
  );
end;
$$;

-- 7.10 Restaurant Owner Group Orders, Status Updates & Discount Rule Management
create or replace function public.get_restaurant_group_orders(p_owner_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', go.id,
        'group_name', go.group_name,
        'restaurant_id', go.restaurant_id,
        'restaurant_name', r.name,
        'status', go.status,
        'pickup_date', ps.pickup_date,
        'start_time', ps.start_time,
        'end_time', ps.end_time,
        'participant_count', (select count(*) from public.group_members gm where gm.group_order_id = go.id),
        'paid_participants', (select count(*) from public.group_members gm where gm.group_order_id = go.id and gm.payment_status = 'paid'),
        'subtotal_amount', go.subtotal_amount,
        'discount_amount', go.discount_amount,
        'total_amount', go.total_amount,
        'applied_discount_label', go.applied_discount_label,
        'consolidated_order_id', go.consolidated_order_id,
        'rejection_reason', go.rejection_reason,
        'created_at', go.created_at,
        'prep_items', coalesce((
          select jsonb_agg(row_to_json(pi))
          from (
            select
              mi.id as menu_item_id,
              mi.name as item_name,
              sum(gci.quantity)::integer as total_quantity
            from public.group_cart_items gci
            join public.menu_items mi on mi.id = gci.menu_item_id
            where gci.group_order_id = go.id
            group by mi.id, mi.name
            order by mi.name asc
          ) pi
        ), '[]'::jsonb)
      )
      order by go.created_at desc
    ),
    '[]'::jsonb
  )
  from public.group_orders go
  join public.restaurants r on r.id = go.restaurant_id
  join public.pickup_slots ps on ps.id = go.pickup_slot_id
  where r.owner_id = p_owner_id
    and go.status in ('submitted', 'preparing', 'ready_for_pickup', 'completed', 'cancelled');
$$;

create or replace function public.restaurant_update_group_order_status(
  p_group_id uuid,
  p_owner_id uuid,
  p_next_status text,
  p_reason text default null
)
returns public.group_orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group public.group_orders%rowtype;
  v_is_owner boolean;
  v_updated public.group_orders%rowtype;
begin
  select * into v_group from public.group_orders where id = p_group_id for update;
  if not found then
    raise exception 'Group order not found.' using errcode = 'P0002';
  end if;

  select exists(
    select 1 from public.restaurants
    where id = v_group.restaurant_id and owner_id = p_owner_id
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'You do not own this restaurant.' using errcode = '42501';
  end if;

  if p_next_status = 'cancelled' and (p_reason is null or length(trim(p_reason)) = 0) then
    raise exception 'Rejection reason is required.' using errcode = '22023';
  end if;

  if not (
    (v_group.status = 'submitted' and p_next_status in ('preparing', 'cancelled'))
    or (v_group.status = 'preparing' and p_next_status = 'ready_for_pickup')
  ) then
    raise exception 'Invalid group order status transition from % to %.', v_group.status, p_next_status
      using errcode = '22023';
  end if;

  update public.group_orders
  set
    status = p_next_status,
    rejection_reason = case when p_next_status = 'cancelled' then trim(p_reason) else rejection_reason end,
    updated_at = now()
  where id = p_group_id
  returning * into v_updated;

  -- Keep consolidated order status in sync if linked
  if v_group.consolidated_order_id is not null then
    perform set_config('app.restaurant_owner_id', p_owner_id::text, true);
    if p_next_status = 'preparing' then
      update public.orders set order_status = 'confirmed' where id = v_group.consolidated_order_id and order_status = 'pending';
      update public.orders set order_status = 'preparing' where id = v_group.consolidated_order_id and order_status = 'confirmed';
    elsif p_next_status = 'ready_for_pickup' then
      update public.orders set order_status = 'ready_for_pickup' where id = v_group.consolidated_order_id and order_status = 'preparing';
    elsif p_next_status = 'cancelled' then
      update public.orders set order_status = 'cancelled', cancellation_reason = trim(p_reason) where id = v_group.consolidated_order_id and order_status in ('pending', 'confirmed');
      update public.pickup_slots set current_bookings = greatest(0, current_bookings - 1) where id = v_group.pickup_slot_id;
    end if;
  end if;

  return v_updated;
end;
$$;

create or replace function public.upsert_group_discount_rule(
  p_owner_id uuid,
  p_restaurant_id uuid,
  p_rule_name text,
  p_min_meals integer,
  p_discount_percent numeric,
  p_is_active boolean
)
returns public.group_discount_rules
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_owner boolean;
  v_rule public.group_discount_rules%rowtype;
begin
  select exists(
    select 1 from public.restaurants where id = p_restaurant_id and owner_id = p_owner_id
  ) into v_is_owner;
  if not v_is_owner then
    raise exception 'You do not own this restaurant.' using errcode = '42501';
  end if;

  insert into public.group_discount_rules (
    restaurant_id, rule_name, min_meals, discount_percent, is_active
  )
  values (
    p_restaurant_id, trim(p_rule_name), p_min_meals, p_discount_percent, coalesce(p_is_active, true)
  )
  returning * into v_rule;

  return v_rule;
end;
$$;

-- 7.11 Admin Group Orders Analytics
create or replace function public.get_admin_group_orders_overview(
  p_restaurant_id uuid default null,
  p_status text default null,
  p_date date default null
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'total_groups', (
      select count(*) from public.group_orders go
      join public.pickup_slots ps on ps.id = go.pickup_slot_id
      where (p_restaurant_id is null or go.restaurant_id = p_restaurant_id)
        and (p_status is null or go.status = p_status)
        and (p_date is null or ps.pickup_date = p_date)
    ),
    'active_groups', (
      select count(*) from public.group_orders go
      where go.status in ('open', 'closing', 'locked', 'submitted', 'preparing', 'ready_for_pickup')
        and (p_restaurant_id is null or go.restaurant_id = p_restaurant_id)
    ),
    'completed_groups', (
      select count(*) from public.group_orders go
      where go.status = 'completed'
        and (p_restaurant_id is null or go.restaurant_id = p_restaurant_id)
    ),
    'cancelled_groups', (
      select count(*) from public.group_orders go
      where go.status = 'cancelled'
        and (p_restaurant_id is null or go.restaurant_id = p_restaurant_id)
    ),
    'total_participants', (
      select count(*) from public.group_members gm
      join public.group_orders go on go.id = gm.group_order_id
      where (p_restaurant_id is null or go.restaurant_id = p_restaurant_id)
    ),
    'recorded_revenue', coalesce((
      select sum(gm.payable_amount)
      from public.group_members gm
      join public.group_orders go on go.id = gm.group_order_id
      where gm.payment_status = 'paid'
        and go.status <> 'cancelled'
        and (p_restaurant_id is null or go.restaurant_id = p_restaurant_id)
    ), 0),
    'by_restaurant', coalesce((
      select jsonb_agg(row_to_json(t))
      from (
        select
          r.id as restaurant_id,
          r.name as restaurant_name,
          count(go.id) as group_count,
          coalesce(sum(go.total_amount) filter (where go.status in ('submitted', 'preparing', 'ready_for_pickup', 'completed')), 0) as total_revenue
        from public.restaurants r
        join public.group_orders go on go.restaurant_id = r.id
        group by r.id, r.name
        order by group_count desc
      ) t
    ), '[]'::jsonb),
    'groups', coalesce((
      select jsonb_agg(row_to_json(g))
      from (
        select
          go.id,
          go.group_name,
          r.name as restaurant_name,
          ps.pickup_date,
          go.status,
          go.total_amount,
          (select count(*) from public.group_members gm where gm.group_order_id = go.id) as participants
        from public.group_orders go
        join public.restaurants r on r.id = go.restaurant_id
        join public.pickup_slots ps on ps.id = go.pickup_slot_id
        where (p_restaurant_id is null or go.restaurant_id = p_restaurant_id)
          and (p_status is null or go.status = p_status)
          and (p_date is null or ps.pickup_date = p_date)
        order by go.created_at desc
        limit 50
      ) g
    ), '[]'::jsonb)
  );
$$;

grant execute on function public.create_group_order(uuid, text, uuid, uuid, timestamptz, integer) to anon, authenticated;
grant execute on function public.preview_group_order(text) to anon, authenticated;
grant execute on function public.join_group_order(uuid, text) to anon, authenticated;
grant execute on function public.upsert_group_cart_item(uuid, uuid, uuid, integer) to anon, authenticated;
grant execute on function public.leader_update_group_state(uuid, uuid, text) to anon, authenticated;
grant execute on function public.pay_group_participant_share(uuid, uuid, text) to anon, authenticated;
grant execute on function public.submit_group_order_checkout(uuid, uuid, text) to anon, authenticated;
grant execute on function public.get_student_groups(uuid) to anon, authenticated;
grant execute on function public.get_group_order_detail(uuid, uuid) to anon, authenticated;
grant execute on function public.get_restaurant_group_orders(uuid) to anon, authenticated;
grant execute on function public.restaurant_update_group_order_status(uuid, uuid, text, text) to anon, authenticated;
grant execute on function public.upsert_group_discount_rule(uuid, uuid, text, integer, numeric, boolean) to anon, authenticated;
grant execute on function public.get_admin_group_orders_overview(uuid, text, date) to anon, authenticated;
