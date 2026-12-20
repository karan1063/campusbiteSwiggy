-- ============================================================================
-- CampusBite Phase 12 Enhancement: Restaurant + Hub QR Pickup Verification
-- Allows authorized Restaurant Owners to verify their own students' QR /
-- Pickup IDs directly, atomically syncing Restaurant + Admin dashboards to
-- Picked Up / Completed.
-- ============================================================================

create or replace function public.verify_pickup_pass_preview(
  p_staff_id text,
  p_staff_role text,
  p_token_or_ref text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_clean text;
  v_pass public.pickup_passes%rowtype;
  v_rest_name text;
  v_slot_text text;
  v_eligibility text;
  v_reason text;
  v_is_owner boolean;
begin
  if p_staff_role not in ('admin', 'restaurant') then
    raise exception 'Unauthorized: restaurant owner or pickup staff role required.' using errcode = '42501';
  end if;

  v_clean := trim(coalesce(p_token_or_ref, ''));
  if v_clean like 'CB-PKP:%' then
    v_clean := substr(v_clean, 8);
  end if;

  select * into v_pass
  from public.pickup_passes
  where pass_token = v_clean or upper(pickup_ref) = upper(v_clean);

  if not found then
    return jsonb_build_object(
      'found', false,
      'eligibility', 'invalid',
      'reason', 'Invalid QR code or pickup reference.'
    );
  end if;

  if p_staff_role = 'restaurant' then
    select exists(
      select 1 from public.restaurants r
      where r.id = v_pass.restaurant_id and r.owner_id = p_staff_id::uuid
    ) into v_is_owner;
    if not v_is_owner then
      raise exception 'This pickup pass belongs to a different restaurant.' using errcode = '42501';
    end if;
  end if;

  select name into v_rest_name from public.restaurants where id = v_pass.restaurant_id;
  select coalesce(pickup_date::text || ' ' || left(start_time::text, 5) || '-' || left(end_time::text, 5), v_pass.pickup_date::text)
    into v_slot_text
  from public.pickup_slots where id = v_pass.pickup_slot_id;

  if v_pass.pass_status = 'collected' then
    v_eligibility := 'already_collected';
    v_reason := 'Pickup already completed.';
  elsif v_pass.pass_status = 'cancelled' then
    v_eligibility := 'cancelled';
    v_reason := 'Order or meal was cancelled, skipped, or paused.';
  elsif v_pass.pickup_date < current_date then
    v_eligibility := 'expired';
    v_reason := 'Pickup pass expired on ' || v_pass.pickup_date::text || '.';
  elsif v_pass.pickup_date > current_date then
    v_eligibility := 'wrong_date';
    v_reason := 'Wrong pickup date: scheduled for ' || v_pass.pickup_date::text || '.';
  elsif v_pass.pass_status = 'awaiting_preparation' then
    v_eligibility := 'not_ready';
    v_reason := 'Order is not yet ready for pickup.';
  else
    v_eligibility := 'eligible';
    v_reason := 'Valid QR / Pickup ID — ready to complete pickup.';
  end if;

  return jsonb_build_object(
    'found', true,
    'eligibility', v_eligibility,
    'reason', v_reason,
    'pass', jsonb_build_object(
      'id', v_pass.id,
      'order_id', v_pass.order_id,
      'pass_type', v_pass.pass_type,
      'pickup_ref', v_pass.pickup_ref,
      'pass_status', v_pass.pass_status,
      'pickup_date', v_pass.pickup_date,
      'slot_label', coalesce(v_slot_text, v_pass.pickup_date::text),
      'restaurant_name', v_rest_name,
      'collected_at', v_pass.collected_at
    )
  );
end;
$$;

create or replace function public.collect_pickup_pass_atomic(
  p_staff_id text,
  p_staff_role text,
  p_token_or_ref text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text;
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

  if v_pass.pass_status = 'subscription_meal' then
    null;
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
    jsonb_build_object('pickup_ref', v_pass.pickup_ref, 'pass_type', v_pass.pass_type)
  );

  insert into public.notifications (user_id, message)
  values (
    v_pass.student_id,
    'Pickup Done! Pass ' || v_pass.pickup_ref || ' has been verified and collected.'
  );

  return jsonb_build_object(
    'collected', true,
    'order_id', v_pass.order_id,
    'pickup_ref', v_updated.pickup_ref,
    'collected_at', v_updated.collected_at,
    'pass_type', v_updated.pass_type
  );
end;
$$;
