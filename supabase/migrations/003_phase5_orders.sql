-- CampusBite Phase 5 Migration: Additive Order Placement & Demo Student Support
-- Safe, non-destructive migration.

-- 1. Add payment_method and idempotency_key to orders
alter table public.orders
  add column if not exists payment_method text not null default 'upi_simulated'
    check (payment_method in ('upi_simulated', 'cash_on_pickup'));

alter table public.orders
  add column if not exists idempotency_key text;

create unique index if not exists idx_orders_idempotency_key
  on public.orders(idempotency_key)
  where idempotency_key is not null;

-- 2. Ensure demo student account exists in auth.users and public.profiles
-- Uses deterministic UUID matching src/features/auth/demo-accounts.ts
insert into auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data
)
values (
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'student@campusbite.demo',
  '',
  now(),
  now(),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Aarav Sharma (Demo Student)"}'::jsonb
)
on conflict (id) do nothing;

insert into public.profiles (id, full_name, email, role)
values (
  '00000000-0000-4000-8000-000000000001',
  'Aarav Sharma (Demo Student)',
  'student@campusbite.demo',
  'student'
)
on conflict (id) do nothing;

-- 3. Atomic order placement RPC for demo student sessions
-- Validates restaurant, menu item availability, slot capacity (FOR UPDATE),
-- idempotency key, computes authoritative prices, and increments slot bookings.
create or replace function public.place_demo_order(
  p_student_id uuid,
  p_restaurant_id uuid,
  p_pickup_slot_id uuid,
  p_items jsonb,
  p_payment_method text,
  p_idempotency_key text
)
returns table (
  order_id uuid,
  pickup_code text,
  total_amount numeric,
  payment_status text,
  order_status text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.orders%rowtype;
  v_restaurant public.restaurants%rowtype;
  v_slot public.pickup_slots%rowtype;
  v_item jsonb;
  v_menu_item_id uuid;
  v_qty integer;
  v_price numeric(10, 2);
  v_subtotal numeric(10, 2);
  v_total numeric(10, 2) := 0;
  v_order_id uuid;
  v_pickup_code text;
  v_payment_status text;
begin
  if p_student_id is null then
    raise exception 'Student ID is required.' using errcode = '28000';
  end if;

  if p_payment_method not in ('upi_simulated', 'cash_on_pickup') then
    raise exception 'Invalid payment method.' using errcode = '22023';
  end if;

  -- Idempotency check: prevent duplicate submissions
  if p_idempotency_key is not null and length(trim(p_idempotency_key)) > 0 then
    select * into v_existing
    from public.orders
    where idempotency_key = p_idempotency_key;

    if found then
      return query
      select
        v_existing.id,
        v_existing.pickup_code,
        v_existing.total_amount,
        v_existing.payment_status,
        v_existing.order_status;
      return;
    end if;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart cannot be empty.' using errcode = '22023';
  end if;

  select * into v_restaurant
  from public.restaurants
  where id = p_restaurant_id;

  if not found or not v_restaurant.is_active then
    raise exception 'Selected restaurant is not active.' using errcode = '22023';
  end if;

  -- Lock pickup slot row to prevent concurrent overbooking
  select * into v_slot
  from public.pickup_slots
  where id = p_pickup_slot_id
  for update;

  if not found then
    raise exception 'Pickup slot not found.' using errcode = 'P0002';
  end if;

  if not v_slot.is_active then
    raise exception 'Selected pickup slot is inactive.' using errcode = '22023';
  end if;

  if v_slot.current_bookings >= v_slot.capacity then
    raise exception 'Selected pickup slot is full.' using errcode = 'P0001';
  end if;

  update public.pickup_slots
  set current_bookings = current_bookings + 1
  where id = p_pickup_slot_id;

  v_payment_status := case
    when p_payment_method = 'upi_simulated' then 'paid'
    else 'pending'
  end;

  v_pickup_code := 'CB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.orders (
    student_id,
    restaurant_id,
    pickup_slot_id,
    total_amount,
    order_status,
    payment_status,
    payment_method,
    pickup_code,
    idempotency_key
  )
  values (
    p_student_id,
    p_restaurant_id,
    p_pickup_slot_id,
    0,
    'pending',
    v_payment_status,
    p_payment_method,
    v_pickup_code,
    nullif(trim(coalesce(p_idempotency_key, '')), '')
  )
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
    v_qty := (v_item ->> 'quantity')::integer;

    if v_qty is null or v_qty <= 0 then
      raise exception 'Item quantity must be at least 1.' using errcode = '22023';
    end if;

    select mi.price into v_price
    from public.menu_items mi
    where mi.id = v_menu_item_id
      and mi.restaurant_id = p_restaurant_id
      and mi.is_available = true;

    if not found then
      raise exception 'One or more menu items are unavailable.' using errcode = '22023';
    end if;

    v_subtotal := round(v_price * v_qty, 2);
    v_total := round(v_total + v_subtotal, 2);

    insert into public.order_items (
      order_id,
      menu_item_id,
      quantity,
      unit_price,
      subtotal
    )
    values (
      v_order_id,
      v_menu_item_id,
      v_qty,
      v_price,
      v_subtotal
    );
  end loop;

  update public.orders
  set total_amount = v_total
  where id = v_order_id;

  return query
  select v_order_id, v_pickup_code, v_total, v_payment_status, 'pending'::text;
end;
$$;

-- 4. Scoped read RPCs for student order history and detail (enforces student_id)
create or replace function public.get_student_orders(p_student_id uuid)
returns table (
  id uuid,
  restaurant_id uuid,
  restaurant_name text,
  pickup_slot_id uuid,
  pickup_date date,
  start_time time,
  end_time time,
  total_amount numeric,
  order_status text,
  payment_status text,
  payment_method text,
  pickup_code text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    o.id,
    o.restaurant_id,
    r.name as restaurant_name,
    o.pickup_slot_id,
    ps.pickup_date,
    ps.start_time,
    ps.end_time,
    o.total_amount,
    o.order_status,
    o.payment_status,
    o.payment_method,
    o.pickup_code,
    o.created_at
  from public.orders o
  join public.restaurants r on r.id = o.restaurant_id
  join public.pickup_slots ps on ps.id = o.pickup_slot_id
  where o.student_id = p_student_id
  order by o.created_at desc;
$$;

create or replace function public.get_student_order_detail(
  p_order_id uuid,
  p_student_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_order jsonb;
  v_items jsonb;
begin
  select jsonb_build_object(
    'id', o.id,
    'student_id', o.student_id,
    'restaurant_id', o.restaurant_id,
    'restaurant_name', r.name,
    'pickup_slot_id', o.pickup_slot_id,
    'pickup_date', ps.pickup_date,
    'start_time', ps.start_time,
    'end_time', ps.end_time,
    'total_amount', o.total_amount,
    'order_status', o.order_status,
    'payment_status', o.payment_status,
    'payment_method', o.payment_method,
    'pickup_code', o.pickup_code,
    'created_at', o.created_at
  )
  into v_order
  from public.orders o
  join public.restaurants r on r.id = o.restaurant_id
  join public.pickup_slots ps on ps.id = o.pickup_slot_id
  where o.id = p_order_id
    and o.student_id = p_student_id;

  if v_order is null then
    return null;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', oi.id,
        'menu_item_id', oi.menu_item_id,
        'item_name', mi.name,
        'quantity', oi.quantity,
        'unit_price', oi.unit_price,
        'subtotal', oi.subtotal
      )
      order by oi.created_at asc
    ),
    '[]'::jsonb
  )
  into v_items
  from public.order_items oi
  join public.menu_items mi on mi.id = oi.menu_item_id
  where oi.order_id = p_order_id;

  return v_order || jsonb_build_object('items', v_items);
end;
$$;

grant execute on function public.place_demo_order(uuid, uuid, uuid, jsonb, text, text) to anon, authenticated;
grant execute on function public.get_student_orders(uuid) to anon, authenticated;
grant execute on function public.get_student_order_detail(uuid, uuid) to anon, authenticated;
