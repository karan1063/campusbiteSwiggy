-- ============================================================================
-- CampusBite Phase 12 Final Data Completeness & Demo Readiness Fix:
--   1. Idempotent Pickup Slot Seeding (current_date .. current_date + 7 days)
--   2. Server-Side Past-Date Booking Guard Trigger on orders
--   3. Demo Delivery Partner Coverage:
--      - 3 Approved & Active partners
--      - 1 Suspended partner
--      - 1 Pending-Approval partner
--   4. Admin Partner Listing & Safe Assignment RPC (blocks pending/suspended)
-- Preserves all existing bookings, orders, and RLS policies.
-- ============================================================================

-- 1. Idempotently seed pickup slots from current_date through current_date + 7 days
do $$
declare
  v_offset integer;
  v_date date;
begin
  for v_offset in 0..7 loop
    v_date := current_date + v_offset;
    insert into public.pickup_slots (pickup_date, start_time, end_time, capacity, current_bookings, is_active)
    values
      (v_date, '12:00:00', '12:30:00', 40, 0, true),
      (v_date, '12:30:00', '13:00:00', 60, 0, true),
      (v_date, '13:00:00', '13:30:00', 60, 0, true),
      (v_date, '13:30:00', '14:00:00', 40, 0, true)
    on conflict (pickup_date, start_time, end_time) do nothing;
  end loop;
end $$;

-- 2. Server-side guard preventing new orders on past pickup dates
create or replace function public.enforce_order_slot_not_past()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slot_date date;
begin
  select pickup_date into v_slot_date
  from public.pickup_slots
  where id = new.pickup_slot_id;

  if v_slot_date is not null and v_slot_date < current_date then
    raise exception 'Cannot book a pickup slot for a past date (%).', v_slot_date
      using errcode = '22023';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_order_slot_not_past on public.orders;
create trigger trg_enforce_order_slot_not_past
  before insert on public.orders
  for each row
  execute function public.enforce_order_slot_not_past();

-- 3. Extend delivery_partners with explicit approval_status
alter table public.delivery_partners
  add column if not exists approval_status text not null default 'approved';

alter table public.delivery_partners
  drop constraint if exists delivery_partners_approval_status_check;

alter table public.delivery_partners
  add constraint delivery_partners_approval_status_check
  check (approval_status in ('pending', 'approved', 'suspended'));

update public.delivery_partners
set approval_status = 'suspended'
where is_suspended = true;

-- Seed 2 additional Approved & Active partners + 1 Pending-Approval partner
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
values
  (
    '00000000-0000-4000-8000-000000000033',
    '00000000-0000-4000-8000-000000000000',
    'authenticated', 'authenticated',
    'delivery2@campusbite.demo',
    '$2a$10$demoPlaceholderHashOnlyNotForLogin0000000000000000000000',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Ananya Iyer (Demo Delivery Partner 2)","role":"delivery"}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000034',
    '00000000-0000-4000-8000-000000000000',
    'authenticated', 'authenticated',
    'delivery3@campusbite.demo',
    '$2a$10$demoPlaceholderHashOnlyNotForLogin0000000000000000000000',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Kabir Mehta (Demo Delivery Partner 3)","role":"delivery"}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000035',
    '00000000-0000-4000-8000-000000000000',
    'authenticated', 'authenticated',
    'delivery-pending@campusbite.demo',
    '$2a$10$demoPlaceholderHashOnlyNotForLogin0000000000000000000000',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Pending Partner (Demo)","role":"delivery"}'::jsonb
  )
on conflict (id) do nothing;

insert into public.profiles (id, full_name, email, role)
values
  ('00000000-0000-4000-8000-000000000033', 'Ananya Iyer (Demo Delivery Partner 2)', 'delivery2@campusbite.demo', 'delivery'),
  ('00000000-0000-4000-8000-000000000034', 'Kabir Mehta (Demo Delivery Partner 3)', 'delivery3@campusbite.demo', 'delivery'),
  ('00000000-0000-4000-8000-000000000035', 'Pending Partner (Demo)', 'delivery-pending@campusbite.demo', 'delivery')
on conflict (id) do nothing;

insert into public.delivery_partners (id, full_name, phone_masked, is_active, is_suspended, approval_status)
values
  ('00000000-0000-4000-8000-000000000033', 'Ananya Iyer (Demo Delivery Partner 2)', '+91-98XXX-XX033', true, false, 'approved'),
  ('00000000-0000-4000-8000-000000000034', 'Kabir Mehta (Demo Delivery Partner 3)', '+91-98XXX-XX034', true, false, 'approved'),
  ('00000000-0000-4000-8000-000000000035', 'Pending Partner (Demo)', '+91-98XXX-XX035', false, false, 'pending')
on conflict (id) do nothing;

-- 4. Enforce approval_status = 'approved' in delivery_partner_list_orders & delivery_partner_update_status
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

  if v_partner.approval_status <> 'approved' or not v_partner.is_active or v_partner.is_suspended then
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

create or replace function public.delivery_partner_update_status(
  p_partner_id uuid,
  p_order_id uuid,
  p_next_status text,
  p_reason text default null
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
  if not found or v_partner.approval_status <> 'approved' or not v_partner.is_active or v_partner.is_suspended then
    raise exception 'Delivery partner is pending, suspended, or unauthorized.' using errcode = '42501';
  end if;

  select * into v_del from public.order_deliveries where order_id = p_order_id for update;
  if not found then
    raise exception 'Delivery record not found.' using errcode = 'P0002';
  end if;

  if v_del.partner_id <> p_partner_id then
    raise exception 'You are not assigned to this delivery.' using errcode = '42501';
  end if;

  if p_next_status = 'partner_accepted' and (v_del.delivery_status <> 'partner_assigned' or v_del.accepted_at is not null) then
    raise exception 'Order is not pending acceptance (current status: %).', v_del.delivery_status
      using errcode = '22023';
  end if;

  if (v_del.delivery_status = 'partner_assigned' and p_next_status in ('partner_accepted', 'partner_rejected'))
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
    rejected_at = case when p_next_status = 'partner_rejected' then now() else rejected_at end,
    rejection_reason = case when p_next_status = 'partner_rejected' then coalesce(nullif(trim(p_reason), ''), 'Rejected by delivery partner') else rejection_reason end,
    reached_restaurant_at = case when p_next_status = 'reached_restaurant' then now() else reached_restaurant_at end,
    picked_up_at = case when p_next_status = 'order_picked_up' then now() else picked_up_at end,
    on_the_way_at = case when p_next_status = 'on_the_way' then now() else on_the_way_at end,
    arrived_at = case when p_next_status = 'arrived_at_destination' then now() else arrived_at end,
    updated_at = now()
  where id = v_del.id
  returning * into v_updated;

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
    'accepted_at', v_updated.accepted_at,
    'rejected_at', v_updated.rejected_at,
    'updated_at', v_updated.updated_at,
    'otp_generated', (p_next_status = 'arrived_at_destination')
  );
end;
$$;

-- 5. Admin Delivery Partners Listing & Safe Assignment RPC
create or replace function public.admin_list_delivery_partners()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', dp.id,
        'full_name', dp.full_name,
        'email', p.email,
        'phone_masked', dp.phone_masked,
        'approval_status', dp.approval_status,
        'is_active', dp.is_active,
        'is_suspended', dp.is_suspended,
        'assigned_count', (
          select count(*) from public.order_deliveries od
          where od.partner_id = dp.id and od.delivery_status not in ('delivered_otp_verified', 'cancelled', 'partner_rejected')
        )
      )
      order by
        case dp.approval_status when 'approved' then 0 when 'pending' then 1 else 2 end,
        dp.full_name asc
    ),
    '[]'::jsonb
  )
  from public.delivery_partners dp
  join public.profiles p on p.id = dp.id;
$$;

create or replace function public.admin_assign_delivery_partner(
  p_admin_id text,
  p_order_id uuid,
  p_partner_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_partner public.delivery_partners%rowtype;
  v_del public.order_deliveries%rowtype;
begin
  select * into v_partner from public.delivery_partners where id = p_partner_id;
  if not found then
    raise exception 'Delivery partner not found.' using errcode = 'P0002';
  end if;

  if v_partner.approval_status <> 'approved' or not v_partner.is_active or v_partner.is_suspended then
    raise exception 'Cannot assign order to a % or inactive/suspended partner.', v_partner.approval_status
      using errcode = '22023';
  end if;

  select * into v_del from public.order_deliveries where order_id = p_order_id for update;
  if not found then
    raise exception 'Delivery record not found for order.' using errcode = 'P0002';
  end if;

  update public.order_deliveries
  set
    partner_id = p_partner_id,
    delivery_status = 'partner_assigned',
    assigned_at = now(),
    accepted_at = null,
    rejected_at = null,
    rejection_reason = null,
    updated_at = now()
  where id = v_del.id;

  return jsonb_build_object(
    'order_id', p_order_id,
    'partner_id', p_partner_id,
    'delivery_status', 'partner_assigned'
  );
end;
$$;

grant execute on function public.admin_list_delivery_partners() to anon, authenticated;
grant execute on function public.admin_assign_delivery_partner(text, uuid, uuid) to anon, authenticated;
