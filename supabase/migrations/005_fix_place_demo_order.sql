-- CampusBite Migration 005: Fix place_demo_order to INSERT final trusted total_amount directly
-- Root cause: 003_phase5_orders.sql inserted total_amount = 0 and then ran UPDATE public.orders SET total_amount = v_total,
-- which triggered trg_orders_enforce_updates ("Order identity and total_amount cannot be modified.").
-- Fix: Compute authoritative total_amount from menu_items BEFORE inserting into orders; never UPDATE orders.total_amount.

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

  -- 1. Validate all menu items and compute authoritative total BEFORE inserting order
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
  end loop;

  -- 2. Lock pickup slot row to prevent concurrent overbooking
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

  -- 3. Insert order ONCE with its final trusted total_amount (no subsequent UPDATE)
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
    v_total,
    'pending',
    v_payment_status,
    p_payment_method,
    v_pickup_code,
    nullif(trim(coalesce(p_idempotency_key, '')), '')
  )
  returning id into v_order_id;

  -- 4. Insert order_items preserving historical unit_price & subtotal
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
    v_qty := (v_item ->> 'quantity')::integer;

    select mi.price into v_price
    from public.menu_items mi
    where mi.id = v_menu_item_id
      and mi.restaurant_id = p_restaurant_id
      and mi.is_available = true;

    v_subtotal := round(v_price * v_qty, 2);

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

  return query
  select v_order_id, v_pickup_code, v_total, v_payment_status, 'pending'::text;
end;
$$;
