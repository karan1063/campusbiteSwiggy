-- ============================================================================
-- CampusBite Phase 12 Enhancement:
--   1. QR vs Manual Pickup Audit Method + Order-Specific Pickup Pass RPC
--   2. Delivery Partner Role & Delivery Partners Table
--   3. 10-Step Delivery Tracking Timeline + Encrypted/Hashed Delivery OTP
-- Safe, additive migration. Preserves Phases 1-12 data, RLS, and triggers.
-- ============================================================================

-- 1. Extend profiles.role to allow 'delivery'
alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('student', 'restaurant', 'admin', 'delivery'));

-- 2. Delivery Partners table + Demo Delivery Accounts
create table if not exists public.delivery_partners (
  id uuid primary key references public.profiles(id) on delete cascade,
  full_name text not null,
  phone_masked text not null default '+91-98XXX-XX031',
  is_active boolean not null default true,
  is_suspended boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.delivery_partners enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'delivery_partners'
      and policyname = 'delivery_partners_select_all'
  ) then
    create policy delivery_partners_select_all
      on public.delivery_partners for select
      to authenticated
      using (true);
  end if;
end $$;

-- Seed 2 demo delivery accounts (1 active, 1 suspended for security testing)
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
values
  (
    '00000000-0000-4000-8000-000000000031',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'delivery@campusbite.demo',
    '$2a$10$demoPlaceholderHashOnlyNotForLogin0000000000000000000000',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Vikram Rao (Demo Delivery Partner)","role":"delivery"}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000032',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'delivery-suspended@campusbite.demo',
    '$2a$10$demoPlaceholderHashOnlyNotForLogin0000000000000000000000',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Suspended Partner (Demo)","role":"delivery"}'::jsonb
  )
on conflict (id) do nothing;

insert into public.profiles (id, full_name, email, role)
values
  ('00000000-0000-4000-8000-000000000031', 'Vikram Rao (Demo Delivery Partner)', 'delivery@campusbite.demo', 'delivery'),
  ('00000000-0000-4000-8000-000000000032', 'Suspended Partner (Demo)', 'delivery-suspended@campusbite.demo', 'delivery')
on conflict (id) do nothing;

insert into public.delivery_partners (id, full_name, phone_masked, is_active, is_suspended)
values
  ('00000000-0000-4000-8000-000000000031', 'Vikram Rao (Demo Delivery Partner)', '+91-98XXX-XX031', true, false),
  ('00000000-0000-4000-8000-000000000032', 'Suspended Partner (Demo)', '+91-98XXX-XX032', false, true)
on conflict (id) do nothing;

-- 3. Extend orders with fulfilment_type and delivery_address
alter table public.orders
  add column if not exists fulfilment_type text not null default 'pickup',
  add column if not exists delivery_address text;

alter table public.orders
  drop constraint if exists orders_fulfilment_type_check;

alter table public.orders
  add constraint orders_fulfilment_type_check
  check (fulfilment_type in ('pickup', 'delivery'));

-- 4. Order Deliveries (10-Step Tracking + Secure Hashed/Encrypted OTP)
create table if not exists public.order_deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  partner_id uuid references public.delivery_partners(id) on delete set null,
  delivery_status text not null default 'order_confirmed'
    check (delivery_status in (
      'order_confirmed',
      'restaurant_preparing',
      'ready_for_pickup',
      'partner_assigned',
      'partner_accepted',
      'reached_restaurant',
      'order_picked_up',
      'on_the_way',
      'arrived_at_destination',
      'delivered_otp_verified',
      'cancelled'
    )),
  confirmed_at timestamptz not null default now(),
  preparing_at timestamptz,
  ready_at timestamptz,
  assigned_at timestamptz,
  accepted_at timestamptz,
  reached_restaurant_at timestamptz,
  picked_up_at timestamptz,
  on_the_way_at timestamptz,
  arrived_at timestamptz,
  delivered_at timestamptz,
  otp_hash text,
  otp_ciphertext bytea,
  otp_expires_at timestamptz,
  otp_attempts integer not null default 0,
  otp_used_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_order_deliveries_partner
  on public.order_deliveries(partner_id, delivery_status);

alter table public.order_deliveries enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'order_deliveries'
      and policyname = 'order_deliveries_select_authorized'
  ) then
    create policy order_deliveries_select_authorized
      on public.order_deliveries for select
      to authenticated
      using (
        public.is_admin()
        or partner_id = auth.uid()
        or exists (
          select 1 from public.orders o
          where o.id = order_deliveries.order_id and o.student_id = auth.uid()
        )
      );
  end if;
end $$;

-- 5. Update collect_pickup_pass_atomic to distinguish qr_scan vs manual_code
create or replace function public.collect_pickup_pass_atomic(
  p_staff_id text,
  p_staff_role text,
  p_token_or_ref text,
  p_verification_method text default 'manual_code'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text;
  v_method text;
  v_pass public.pickup_passes%rowtype;
  v_updated public.pickup_passes%rowtype;
  v_sub_status text;
  v_meal_status text;
  v_remaining integer;
  v_is_owner boolean;
begin
  if p_staff_role not in ('admin', 'restaurant') then
    raise exception 'Unauthorized: only authorized restaurant owner or pickup staff can verify pickup.' using errcode = '42501';
  end if;

  v_method := case when p_verification_method = 'qr_scan' then 'qr_scan' else 'manual_code' end;

  v_clean := trim(coalesce(p_token_or_ref, ''));
  if v_clean like 'CB-PKP:%' then
    v_clean := substr(v_clean, 8);
  end if;

  select * into v_pass
  from public.pickup_passes
  where pass_token = v_clean or upper(pickup_ref) = upper(v_clean)
  for update;

  if not found then
    raise exception 'Invalid QR code or pickup reference.' using errcode = 'P0002';
  end if;

  if p_staff_role = 'restaurant' then
    select exists(
      select 1 from public.restaurants r
      where r.id = v_pass.restaurant_id and r.owner_id = p_staff_id::uuid
    ) into v_is_owner;
    if not v_is_owner then
      raise exception 'You do not own this restaurant.' using errcode = '42501';
    end if;
  end if;

  if v_pass.pass_status = 'collected' then
    raise exception 'Duplicate scan rejected: already picked up at %.', v_pass.collected_at using errcode = '22023';
  end if;

  if v_pass.pass_status = 'cancelled' then
    raise exception 'Cannot collect a cancelled, skipped, or paused pass.' using errcode = '22023';
  end if;

  if v_pass.pickup_date < current_date then
    update public.pickup_passes set pass_status = 'expired', updated_at = now() where id = v_pass.id;
    raise exception 'Pickup pass has expired (%).', v_pass.pickup_date using errcode = '22023';
  end if;

  if v_pass.pickup_date > current_date then
    raise exception 'Wrong pickup date: scheduled for %.', v_pass.pickup_date using errcode = '22023';
  end if;

  if v_pass.pass_status = 'awaiting_preparation' then
    raise exception 'Order is not yet ready for pickup.' using errcode = '22023';
  end if;

  if v_pass.pass_type = 'subscription_meal' then
    select s.status, sm.meal_status into v_sub_status, v_meal_status
    from public.subscription_meals sm
    join public.subscriptions s on s.id = sm.subscription_id
    where sm.id = v_pass.subscription_meal_id;

    if v_sub_status <> 'active' or v_meal_status <> 'scheduled' then
      update public.pickup_passes set pass_status = 'cancelled', updated_at = now() where id = v_pass.id;
      raise exception 'Subscription meal is paused, skipped, or ineligible.' using errcode = '22023';
    end if;

    update public.subscription_meals
    set meal_status = 'picked_up'
    where id = v_pass.subscription_meal_id;
  end if;

  update public.pickup_passes
  set
    pass_status = 'collected',
    collected_at = now(),
    collected_by = p_staff_id,
    updated_at = now()
  where id = v_pass.id
  returning * into v_updated;

  if v_pass.pass_type = 'individual' and v_pass.order_id is not null then
    perform set_config('app.pickup_hub_staff_id', p_staff_id, true);
    update public.orders
    set order_status = 'picked_up',
        picked_up_at = coalesce(picked_up_at, now())
    where id = v_pass.order_id and order_status in ('ready_for_pickup', 'preparing', 'confirmed', 'pending');

    declare
      v_verifier_uuid uuid;
    begin
      if p_staff_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        v_verifier_uuid := p_staff_id::uuid;
      else
        select id into v_verifier_uuid from public.profiles where role = 'admin' limit 1;
      end if;

      if v_verifier_uuid is not null then
        insert into public.pickup_verifications (order_id, verified_by)
        values (v_pass.order_id, v_verifier_uuid)
        on conflict (order_id) do nothing;
      end if;
    end;
  end if;

  if v_pass.pass_type = 'group_participant' and v_pass.group_order_id is not null then
    select count(*) into v_remaining
    from public.pickup_passes
    where group_order_id = v_pass.group_order_id
      and pass_type = 'group_participant'
      and pass_status <> 'collected';

    if v_remaining = 0 then
      update public.group_orders
      set status = 'completed', updated_at = now()
      where id = v_pass.group_order_id;

      if v_pass.order_id is not null then
        perform set_config('app.pickup_hub_staff_id', p_staff_id, true);
        update public.orders
        set order_status = 'picked_up',
            picked_up_at = coalesce(picked_up_at, now())
        where id = v_pass.order_id;
      end if;
    end if;
  end if;

  insert into public.pickup_audit_events (pickup_pass_id, event_type, actor_id, actor_role, details)
  values (
    v_pass.id,
    'collected',
    p_staff_id,
    p_staff_role,
    jsonb_build_object(
      'pickup_ref', v_pass.pickup_ref,
      'pass_type', v_pass.pass_type,
      'verification_method', v_method
    )
  );

  insert into public.notifications (user_id, message)
  values (
    v_pass.student_id,
    'Pickup Done! Pass ' || v_pass.pickup_ref || ' verified via ' || v_method || ' and collected.'
  );

  return jsonb_build_object(
    'collected', true,
    'order_id', v_pass.order_id,
    'pickup_ref', v_updated.pickup_ref,
    'collected_at', v_updated.collected_at,
    'pass_type', v_updated.pass_type,
    'verification_method', v_method
  );
end;
$$;

-- 6. Order-Specific Pickup Pass lookup for /student/orders/[id]
create or replace function public.get_order_pickup_pass(
  p_order_id uuid,
  p_student_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_res jsonb;
begin
  perform public.get_or_issue_student_pickup_passes(p_student_id);

  select jsonb_build_object(
    'id', pp.id,
    'order_id', pp.order_id,
    'pickup_ref', pp.pickup_ref,
    'qr_payload', 'CB-PKP:' || pp.pass_token,
    'pass_status', pp.pass_status,
    'pickup_date', pp.pickup_date,
    'restaurant_name', r.name,
    'collected_at', pp.collected_at,
    'instructions', h.instructions
  ) into v_res
  from public.pickup_passes pp
  join public.restaurants r on r.id = pp.restaurant_id
  join public.pickup_hub_config h on h.id = 1
  where pp.order_id = p_order_id
    and pp.student_id = p_student_id
  limit 1;

  return v_res;
end;
$$;

-- 7. Initialize / Assign Delivery Tracking for an order
create or replace function public.init_order_delivery(
  p_order_id uuid,
  p_delivery_address text default 'Campus Hostel / Academic Block'
)
returns public.order_deliveries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_del public.order_deliveries%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found then
    raise exception 'Order not found.' using errcode = 'P0002';
  end if;

  perform set_config('app.delivery_init', 'true', true);
  update public.orders
  set
    fulfilment_type = 'delivery',
    delivery_address = coalesce(nullif(trim(p_delivery_address), ''), 'Campus Delivery Point')
  where id = p_order_id;

  insert into public.order_deliveries (
    order_id, partner_id, delivery_status,
    confirmed_at, assigned_at
  )
  values (
    p_order_id,
    '00000000-0000-4000-8000-000000000031',
    'partner_assigned',
    now(),
    now()
  )
  on conflict (order_id) do update set
    partner_id = coalesce(public.order_deliveries.partner_id, '00000000-0000-4000-8000-000000000031'),
    updated_at = now()
  returning * into v_del;

  return v_del;
end;
$$;

-- 8. Delivery Partner: List Assigned Orders
create or replace function public.delivery_partner_list_orders(
  p_partner_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_partner public.delivery_partners%rowtype;
begin
  select * into v_partner from public.delivery_partners where id = p_partner_id;
  if not found then
    raise exception 'Delivery partner profile not found.' using errcode = '42501';
  end if;

  if not v_partner.is_active or v_partner.is_suspended then
    return jsonb_build_object(
      'partner', row_to_json(v_partner),
      'suspended', true,
      'orders', '[]'::jsonb
    );
  end if;

  return jsonb_build_object(
    'partner', row_to_json(v_partner),
    'suspended', false,
    'orders', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'delivery_id', od.id,
          'order_id', o.id,
          'pickup_code', o.pickup_code,
          'delivery_status', od.delivery_status,
          'restaurant_name', r.name,
          'restaurant_address', r.address,
          'student_name', p.full_name,
          'delivery_address', coalesce(o.delivery_address, 'Campus Delivery Point'),
          'total_amount', o.total_amount,
          'updated_at', od.updated_at,
          'otp_expires_at', od.otp_expires_at
        )
        order by od.updated_at desc
      )
      from public.order_deliveries od
      join public.orders o on o.id = od.order_id
      join public.restaurants r on r.id = o.restaurant_id
      join public.profiles p on p.id = o.student_id
      where od.partner_id = p_partner_id
    ), '[]'::jsonb)
  );
end;
$$;

-- 9. Delivery Partner: Strict 10-Step Status Transition + OTP Generation at Arrival
create or replace function public.delivery_partner_update_status(
  p_partner_id uuid,
  p_order_id uuid,
  p_next_status text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_partner public.delivery_partners%rowtype;
  v_del public.order_deliveries%rowtype;
  v_updated public.order_deliveries%rowtype;
  v_valid boolean := false;
  v_otp text;
  v_order public.orders%rowtype;
begin
  select * into v_partner from public.delivery_partners where id = p_partner_id;
  if not found or not v_partner.is_active or v_partner.is_suspended then
    raise exception 'Delivery partner is suspended or unauthorized.' using errcode = '42501';
  end if;

  select * into v_del from public.order_deliveries where order_id = p_order_id for update;
  if not found then
    raise exception 'Delivery record not found.' using errcode = 'P0002';
  end if;

  if v_del.partner_id <> p_partner_id then
    raise exception 'You are not assigned to this delivery.' using errcode = '42501';
  end if;

  if (v_del.delivery_status in ('order_confirmed', 'restaurant_preparing', 'ready_for_pickup', 'partner_assigned') and p_next_status = 'partner_accepted')
     or (v_del.delivery_status = 'partner_accepted' and p_next_status = 'reached_restaurant')
     or (v_del.delivery_status = 'reached_restaurant' and p_next_status = 'order_picked_up')
     or (v_del.delivery_status = 'order_picked_up' and p_next_status = 'on_the_way')
     or (v_del.delivery_status = 'on_the_way' and p_next_status = 'arrived_at_destination') then
    v_valid := true;
  end if;

  if not v_valid then
    raise exception 'Invalid delivery status transition from % to %.', v_del.delivery_status, p_next_status
      using errcode = '22023';
  end if;

  update public.order_deliveries
  set
    delivery_status = p_next_status,
    accepted_at = case when p_next_status = 'partner_accepted' then now() else accepted_at end,
    reached_restaurant_at = case when p_next_status = 'reached_restaurant' then now() else reached_restaurant_at end,
    picked_up_at = case when p_next_status = 'order_picked_up' then now() else picked_up_at end,
    on_the_way_at = case when p_next_status = 'on_the_way' then now() else on_the_way_at end,
    arrived_at = case when p_next_status = 'arrived_at_destination' then now() else arrived_at end,
    updated_at = now()
  where id = v_del.id
  returning * into v_updated;

  -- Generate 6-digit hashed + encrypted OTP when arriving at destination
  if p_next_status = 'arrived_at_destination' then
    v_otp := lpad((floor(random() * 900000 + 100000))::integer::text, 6, '0');
    update public.order_deliveries
    set
      otp_hash = encode(digest(p_order_id::text || ':' || v_otp, 'sha256'), 'hex'),
      otp_ciphertext = pgp_sym_encrypt(v_otp, 'cb_delivery_otp_secret_v1'),
      otp_expires_at = now() + interval '15 minutes',
      otp_attempts = 0,
      otp_used_at = null
    where id = v_del.id
    returning * into v_updated;
  end if;

  select * into v_order from public.orders where id = p_order_id;
  insert into public.notifications (user_id, message)
  values (
    v_order.student_id,
    'Delivery update for ' || v_order.pickup_code || ': ' || replace(p_next_status, '_', ' ') || '.'
  );

  return jsonb_build_object(
    'order_id', p_order_id,
    'delivery_status', v_updated.delivery_status,
    'updated_at', v_updated.updated_at,
    'otp_generated', (p_next_status = 'arrived_at_destination')
  );
end;
$$;

-- 10. Delivery Partner: Verify Delivery OTP (Rate-Limited, Single-Use, Expiry)
create or replace function public.delivery_partner_verify_otp(
  p_partner_id uuid,
  p_order_id uuid,
  p_otp text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_partner public.delivery_partners%rowtype;
  v_del public.order_deliveries%rowtype;
  v_expected_hash text;
  v_order public.orders%rowtype;
begin
  select * into v_partner from public.delivery_partners where id = p_partner_id;
  if not found or not v_partner.is_active or v_partner.is_suspended then
    raise exception 'Delivery partner is suspended or unauthorized.' using errcode = '42501';
  end if;

  select * into v_del from public.order_deliveries where order_id = p_order_id for update;
  if not found then
    raise exception 'Delivery record not found.' using errcode = 'P0002';
  end if;

  if v_del.partner_id <> p_partner_id then
    raise exception 'You are not assigned to this delivery.' using errcode = '42501';
  end if;

  if v_del.delivery_status = 'delivered_otp_verified' or v_del.otp_used_at is not null then
    raise exception 'Delivery OTP has already been used.' using errcode = '22023';
  end if;

  if v_del.delivery_status <> 'arrived_at_destination' then
    raise exception 'Partner must reach destination before verifying OTP.' using errcode = '22023';
  end if;

  if v_del.otp_expires_at is null or now() > v_del.otp_expires_at then
    raise exception 'Delivery OTP has expired.' using errcode = '22023';
  end if;

  if v_del.otp_attempts >= 5 then
    raise exception 'Maximum OTP verification attempts exceeded (rate limit).' using errcode = '42901';
  end if;

  v_expected_hash := encode(digest(p_order_id::text || ':' || trim(coalesce(p_otp, '')), 'sha256'), 'hex');
  if v_expected_hash <> v_del.otp_hash then
    update public.order_deliveries
    set otp_attempts = otp_attempts + 1, updated_at = now()
    where id = v_del.id;
    raise exception 'Invalid delivery OTP. Remaining attempts: %.', (4 - v_del.otp_attempts) using errcode = '22023';
  end if;

  update public.order_deliveries
  set
    delivery_status = 'delivered_otp_verified',
    otp_used_at = now(),
    delivered_at = now(),
    updated_at = now()
  where id = v_del.id;

  perform set_config('app.pickup_hub_staff_id', p_partner_id::text, true);
  update public.orders
  set order_status = 'picked_up',
      picked_up_at = coalesce(picked_up_at, now())
  where id = p_order_id;

  select * into v_order from public.orders where id = p_order_id;
  insert into public.notifications (user_id, message)
  values (
    v_order.student_id,
    'Order ' || v_order.pickup_code || ' Delivered — OTP Verified!'
  );

  return jsonb_build_object(
    'delivered', true,
    'order_id', p_order_id,
    'delivery_status', 'delivered_otp_verified',
    'delivered_at', now()
  );
end;
$$;

-- 11. Student Delivery Tracking (decrypts OTP only for owning student at arrival)
create or replace function public.get_student_delivery_tracking(
  p_order_id uuid,
  p_student_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_order public.orders%rowtype;
  v_del public.order_deliveries%rowtype;
  v_partner public.delivery_partners%rowtype;
  v_otp text;
begin
  select * into v_order from public.orders where id = p_order_id and student_id = p_student_id;
  if not found then
    return null;
  end if;

  select * into v_del from public.order_deliveries where order_id = p_order_id;
  if not found then
    return null;
  end if;

  if v_del.partner_id is not null then
    select * into v_partner from public.delivery_partners where id = v_del.partner_id;
  end if;

  if v_del.delivery_status = 'arrived_at_destination'
     and v_del.otp_ciphertext is not null
     and v_del.otp_used_at is null
     and (v_del.otp_expires_at is null or now() <= v_del.otp_expires_at) then
    v_otp := pgp_sym_decrypt(v_del.otp_ciphertext, 'cb_delivery_otp_secret_v1');
  end if;

  return jsonb_build_object(
    'order_id', v_order.id,
    'fulfilment_type', v_order.fulfilment_type,
    'delivery_address', v_order.delivery_address,
    'delivery_status', v_del.delivery_status,
    'partner_name', v_partner.full_name,
    'partner_contact', v_partner.phone_masked,
    'otp', v_otp,
    'otp_expires_at', v_del.otp_expires_at,
    'timestamps', jsonb_build_object(
      'confirmed_at', v_del.confirmed_at,
      'preparing_at', v_del.preparing_at,
      'ready_at', v_del.ready_at,
      'assigned_at', v_del.assigned_at,
      'accepted_at', v_del.accepted_at,
      'reached_restaurant_at', v_del.reached_restaurant_at,
      'picked_up_at', v_del.picked_up_at,
      'on_the_way_at', v_del.on_the_way_at,
      'arrived_at', v_del.arrived_at,
      'delivered_at', v_del.delivered_at
    ),
    'updated_at', v_del.updated_at
  );
end;
$$;

grant execute on function public.collect_pickup_pass_atomic(text, text, text, text) to anon, authenticated;
grant execute on function public.get_order_pickup_pass(uuid, uuid) to anon, authenticated;
grant execute on function public.init_order_delivery(uuid, text) to anon, authenticated;
grant execute on function public.delivery_partner_list_orders(uuid) to anon, authenticated;
grant execute on function public.delivery_partner_update_status(uuid, uuid, text) to anon, authenticated;
grant execute on function public.delivery_partner_verify_otp(uuid, uuid, text) to anon, authenticated;
grant execute on function public.get_student_delivery_tracking(uuid, uuid) to anon, authenticated;

-- 12. Extend enforce_order_update_rules safely for delivery fulfilment initialization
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

  if new.student_id is distinct from old.student_id
     or new.restaurant_id is distinct from old.restaurant_id
     or new.pickup_slot_id is distinct from old.pickup_slot_id
     or new.total_amount is distinct from old.total_amount
     or new.pickup_code is distinct from old.pickup_code then
    raise exception 'Order identity and total_amount cannot be modified.'
      using errcode = '42501';
  end if;

  if nullif(current_setting('app.delivery_init', true), '') = 'true'
     and new.order_status is not distinct from old.order_status then
    return new;
  end if;

  if nullif(current_setting('app.pickup_hub_staff_id', true), '') is not null
     and new.order_status = 'picked_up'
     and old.order_status in ('ready_for_pickup', 'preparing', 'confirmed', 'pending') then
    return new;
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
