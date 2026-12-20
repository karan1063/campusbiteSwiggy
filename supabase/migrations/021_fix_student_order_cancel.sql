-- ============================================================================
-- CampusBite Phase 13.1: Fix Student Order Cancellation Trigger Context
-- Root cause: cancel_student_order updated public.orders without setting a
-- transaction-local student context, causing enforce_order_update_rules() to
-- reject demo-auth cancellations with 42501 ("Unauthorized order modification.").
-- ============================================================================

create or replace function public.cancel_student_order(
  p_order_id uuid,
  p_student_id uuid,
  p_reason text default 'Cancelled by student'
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_updated public.orders%rowtype;
begin
  if p_student_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
    and student_id = p_student_id
  for update;

  if not found then
    raise exception 'Order not found.' using errcode = 'P0002';
  end if;

  if v_order.order_status = 'cancelled' then
    raise exception 'Order is already cancelled.' using errcode = '22023';
  end if;

  if v_order.order_status not in ('pending', 'confirmed') then
    raise exception 'Order cannot be cancelled after preparation has started (current status: %).', v_order.order_status
      using errcode = '22023';
  end if;

  -- Bind transaction-local student cancellation context for enforce_order_update_rules
  perform set_config('app.student_cancel_id', p_student_id::text, true);

  update public.orders
  set
    order_status = 'cancelled',
    cancelled_at = now(),
    cancellation_reason = coalesce(nullif(trim(p_reason), ''), 'Cancelled by student'),
    payment_status = case
      when payment_status = 'paid' then 'refunded'
      else payment_status
    end
  where id = p_order_id
  returning * into v_updated;

  -- Restore pickup slot booking capacity safely
  update public.pickup_slots
  set current_bookings = greatest(0, current_bookings - 1)
  where id = v_order.pickup_slot_id;

  -- Sync pickup pass & delivery record if present
  update public.pickup_passes
  set pass_status = 'cancelled', updated_at = now()
  where order_id = p_order_id and pass_status <> 'collected';

  update public.order_deliveries
  set delivery_status = 'cancelled', updated_at = now()
  where order_id = p_order_id and delivery_status <> 'delivered_otp_verified';

  insert into public.notifications (user_id, message)
  values (
    p_student_id,
    'Order ' || v_order.pickup_code || ' has been cancelled.'
  );

  return v_updated;
end;
$$;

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
  v_rpc_student text;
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

  -- Allow delivery fulfilment initialization without changing order_status
  if nullif(current_setting('app.delivery_init', true), '') = 'true'
     and new.order_status is not distinct from old.order_status then
    return new;
  end if;

  -- Allow authorized Pickup Hub / Delivery OTP verification RPC to mark picked_up
  if nullif(current_setting('app.pickup_hub_staff_id', true), '') is not null
     and new.order_status = 'picked_up'
     and old.order_status in ('ready_for_pickup', 'preparing', 'confirmed', 'pending') then
    return new;
  end if;

  -- Allow authorized student cancellation RPC on own pending/confirmed order
  v_rpc_student := nullif(current_setting('app.student_cancel_id', true), '');
  if v_rpc_student is not null
     and old.student_id = v_rpc_student::uuid
     and old.order_status in ('pending', 'confirmed')
     and new.order_status = 'cancelled' then
    return new;
  end if;

  -- Allow authorized restaurant owner RPC transitions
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

grant execute on function public.cancel_student_order(uuid, uuid, text) to anon, authenticated;
