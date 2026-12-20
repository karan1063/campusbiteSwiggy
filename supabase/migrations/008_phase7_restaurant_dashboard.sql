-- CampusBite Migration 008: Phase 7 Restaurant Owner Dashboard
-- Safe, additive, non-destructive migration.

-- 1. Add optional profile fields to restaurants
alter table public.restaurants
  add column if not exists contact_phone text not null default '',
  add column if not exists opening_hours text not null default '09:00 AM - 09:00 PM';

-- 2. Ensure demo restaurant owner exists in auth.users and public.profiles
-- Matches src/features/auth/demo-accounts.ts UUID: 00000000-0000-4000-8000-000000000002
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
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000000',
  'authenticated',
  'authenticated',
  'restaurant@campusbite.demo',
  '',
  now(),
  now(),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Spice Route Kitchen (Demo)"}'::jsonb
)
on conflict (id) do nothing;

insert into public.profiles (id, full_name, email, role)
values (
  '00000000-0000-4000-8000-000000000002',
  'Spice Route Kitchen (Demo)',
  'restaurant@campusbite.demo',
  'restaurant'
)
on conflict (id) do nothing;

-- Assign demo restaurant ownership to [DEMO] Spice Route Dabba Kitchen if unassigned
update public.restaurants
set owner_id = '00000000-0000-4000-8000-000000000002'
where id = '11111111-1111-4111-8111-111111111101'
  and owner_id is null;

-- 3. Extend enforce_order_update_rules safely to recognize transaction-local restaurant owner RPC context
create or replace function public.enforce_order_update_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_is_owner boolean;
  v_rpc_owner text;
begin
  if current_setting('role', true) = 'service_role' then
    return new;
  end if;

  -- Prevent tampering with core references or server-computed total
  if new.student_id is distinct from old.student_id
     or new.restaurant_id is distinct from old.restaurant_id
     or new.pickup_slot_id is distinct from old.pickup_slot_id
     or new.total_amount is distinct from old.total_amount
     or new.pickup_code is distinct from old.pickup_code then
    raise exception 'Order identity and total_amount cannot be modified.'
      using errcode = '42501';
  end if;

  v_rpc_owner := nullif(current_setting('app.restaurant_owner_id', true), '');
  if v_rpc_owner is not null then
    select exists(
      select 1 from public.restaurants r
      where r.id = old.restaurant_id and r.owner_id = v_rpc_owner::uuid
    ) into v_is_owner;

    if not v_is_owner then
      raise exception 'You do not own this restaurant.' using errcode = '42501';
    end if;

    if new.order_status is distinct from old.order_status then
      if (old.order_status = 'pending' and new.order_status in ('confirmed', 'cancelled'))
         or (old.order_status = 'confirmed' and new.order_status in ('preparing', 'cancelled'))
         or (old.order_status = 'preparing' and new.order_status = 'ready_for_pickup') then
        return new;
      end if;
      raise exception 'Invalid order status transition for restaurant.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  v_role := public.get_my_role();

  if v_role = 'admin' then
    return new;
  end if;

  if v_role = 'student' and old.student_id = auth.uid() then
    if new.order_status is distinct from old.order_status then
      if old.order_status = 'pending' and new.order_status = 'cancelled' then
        return new;
      end if;
      raise exception 'Students may only cancel pending orders.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if v_role = 'restaurant' then
    select exists(
      select 1 from public.restaurants r
      where r.id = old.restaurant_id and r.owner_id = auth.uid()
    ) into v_is_owner;

    if not v_is_owner then
      raise exception 'You do not own this restaurant.' using errcode = '42501';
    end if;

    if new.order_status is distinct from old.order_status then
      if (old.order_status = 'pending' and new.order_status in ('confirmed', 'cancelled'))
         or (old.order_status = 'confirmed' and new.order_status in ('preparing', 'cancelled'))
         or (old.order_status = 'preparing' and new.order_status = 'ready_for_pickup') then
        return new;
      end if;
      raise exception 'Invalid order status transition for restaurant.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  raise exception 'Unauthorized order modification.' using errcode = '42501';
end;
$$;

-- 4. Restaurant-scoped read & update RPCs
create or replace function public.get_restaurant_by_owner(p_owner_id uuid)
returns public.restaurants
language sql
stable
security definer
set search_path = public
as $$
  select *
  from public.restaurants
  where owner_id = p_owner_id
  order by created_at asc
  limit 1;
$$;

create or replace function public.get_restaurant_orders(p_owner_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'student_id', o.student_id,
        'student_name', p.full_name,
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
        'created_at', o.created_at,
        'confirmed_at', o.confirmed_at,
        'preparing_at', o.preparing_at,
        'ready_at', o.ready_at,
        'picked_up_at', o.picked_up_at,
        'cancelled_at', o.cancelled_at,
        'cancellation_reason', o.cancellation_reason,
        'items', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'id', oi.id,
              'menu_item_id', oi.menu_item_id,
              'item_name', mi.name,
              'quantity', oi.quantity,
              'unit_price', oi.unit_price,
              'subtotal', oi.subtotal
            )
            order by oi.created_at asc
          )
          from public.order_items oi
          join public.menu_items mi on mi.id = oi.menu_item_id
          where oi.order_id = o.id
        ), '[]'::jsonb)
      )
      order by o.created_at desc
    ),
    '[]'::jsonb
  )
  from public.orders o
  join public.restaurants r on r.id = o.restaurant_id
  join public.profiles p on p.id = o.student_id
  join public.pickup_slots ps on ps.id = o.pickup_slot_id
  where r.owner_id = p_owner_id;
$$;

create or replace function public.restaurant_update_order_status(
  p_order_id uuid,
  p_owner_id uuid,
  p_next_status text,
  p_reason text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_updated public.orders%rowtype;
  v_is_owner boolean;
begin
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Order not found.' using errcode = 'P0002';
  end if;

  select exists(
    select 1 from public.restaurants r
    where r.id = v_order.restaurant_id and r.owner_id = p_owner_id
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'You do not have permission to manage this order.' using errcode = '42501';
  end if;

  if v_order.order_status = p_next_status then
    raise exception 'Order is already in status %.', p_next_status using errcode = '22023';
  end if;

  if p_next_status = 'cancelled' and (p_reason is null or length(trim(p_reason)) = 0) then
    raise exception 'A rejection reason is required.' using errcode = '22023';
  end if;

  -- Bind transaction-local owner context for enforce_order_update_rules trigger
  perform set_config('app.restaurant_owner_id', p_owner_id::text, true);

  update public.orders
  set
    order_status = p_next_status,
    cancellation_reason = case
      when p_next_status = 'cancelled' then trim(p_reason)
      else cancellation_reason
    end,
    payment_status = case
      when p_next_status = 'cancelled' and payment_status = 'paid' then 'refunded'
      else payment_status
    end
  where id = p_order_id
  returning * into v_updated;

  -- Restore pickup slot capacity if rejected
  if p_next_status = 'cancelled' then
    update public.pickup_slots
    set current_bookings = greatest(0, current_bookings - 1)
    where id = v_order.pickup_slot_id;
  end if;

  return v_updated;
end;
$$;

create or replace function public.update_restaurant_profile(
  p_owner_id uuid,
  p_name text,
  p_description text,
  p_cuisine text,
  p_address text,
  p_image_url text,
  p_contact_phone text,
  p_opening_hours text
)
returns public.restaurants
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated public.restaurants%rowtype;
begin
  if length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'Restaurant name is required.' using errcode = '22023';
  end if;

  update public.restaurants
  set
    name = trim(p_name),
    description = trim(coalesce(p_description, '')),
    cuisine = coalesce(nullif(trim(p_cuisine), ''), cuisine),
    address = trim(coalesce(p_address, '')),
    image_url = nullif(trim(coalesce(p_image_url, '')), ''),
    contact_phone = trim(coalesce(p_contact_phone, '')),
    opening_hours = coalesce(nullif(trim(p_opening_hours), ''), opening_hours)
  where owner_id = p_owner_id
  returning * into v_updated;

  if not found then
    raise exception 'Restaurant not found for this owner.' using errcode = 'P0002';
  end if;

  return v_updated;
end;
$$;

grant execute on function public.get_restaurant_by_owner(uuid) to anon, authenticated;
grant execute on function public.get_restaurant_orders(uuid) to anon, authenticated;
grant execute on function public.restaurant_update_order_status(uuid, uuid, text, text) to anon, authenticated;
grant execute on function public.update_restaurant_profile(uuid, text, text, text, text, text, text, text) to anon, authenticated;
