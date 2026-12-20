-- ============================================================================
-- CampusBite Phase 12 Fix: Explicit Delivery Acceptance & Rejection Lifecycle
-- Ensures assigned orders remain in 'partner_assigned' (Pending Acceptance)
-- until the assigned, active, non-suspended partner explicitly accepts or rejects.
-- ============================================================================

alter table public.order_deliveries
  add column if not exists rejected_at timestamptz,
  add column if not exists rejection_reason text;

alter table public.order_deliveries
  drop constraint if exists order_deliveries_delivery_status_check;

alter table public.order_deliveries
  add constraint order_deliveries_delivery_status_check
  check (delivery_status in (
    'order_confirmed',
    'restaurant_preparing',
    'ready_for_pickup',
    'partner_assigned',
    'partner_accepted',
    'partner_rejected',
    'reached_restaurant',
    'order_picked_up',
    'on_the_way',
    'arrived_at_destination',
    'delivered_otp_verified',
    'cancelled'
  ));

-- 1. init_order_delivery ALWAYS sets 'partner_assigned' with accepted_at = null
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
    confirmed_at, assigned_at, accepted_at, rejected_at
  )
  values (
    p_order_id,
    '00000000-0000-4000-8000-000000000031',
    'partner_assigned',
    now(),
    now(),
    null,
    null
  )
  on conflict (order_id) do update set
    partner_id = coalesce(public.order_deliveries.partner_id, '00000000-0000-4000-8000-000000000031'),
    updated_at = now()
  returning * into v_del;

  return v_del;
end;
$$;

-- 2. Strict delivery_partner_update_status with explicit Accept & Reject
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

  -- Prevent duplicate acceptance
  if p_next_status = 'partner_accepted' and (v_del.delivery_status <> 'partner_assigned' or v_del.accepted_at is not null) then
    raise exception 'Order is not pending acceptance (current status: %).', v_del.delivery_status
      using errcode = '22023';
  end if;

  -- Strict sequential transitions + explicit reject from partner_assigned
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

grant execute on function public.delivery_partner_update_status(uuid, uuid, text, text) to anon, authenticated;
