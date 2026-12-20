-- CampusBite Phase 6 Migration: Student Order Tracking, Cancellation & Notifications
-- Safe, additive, non-destructive migration.

-- 1. Add stage timestamps & cancellation_reason to orders
alter table public.orders
  add column if not exists confirmed_at timestamptz,
  add column if not exists preparing_at timestamptz,
  add column if not exists ready_at timestamptz,
  add column if not exists picked_up_at timestamptz,
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancellation_reason text;

-- 2. Add order_id & event_type to notifications for deduplication
alter table public.notifications
  add column if not exists order_id uuid references public.orders(id) on delete cascade,
  add column if not exists event_type text;

create unique index if not exists idx_notifications_unique_order_event
  on public.notifications(user_id, order_id, event_type)
  where order_id is not null and event_type is not null;

-- 3. Trigger to populate stage timestamps automatically on status transitions
create or replace function public.set_order_stage_timestamps()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.order_status is distinct from old.order_status then
    if new.order_status = 'confirmed' and new.confirmed_at is null then
      new.confirmed_at := now();
    elsif new.order_status = 'preparing' and new.preparing_at is null then
      new.preparing_at := now();
    elsif new.order_status = 'ready_for_pickup' and new.ready_at is null then
      new.ready_at := now();
    elsif new.order_status = 'picked_up' and new.picked_up_at is null then
      new.picked_up_at := now();
    elsif new.order_status = 'cancelled' and new.cancelled_at is null then
      new.cancelled_at := now();
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_orders_stage_timestamps on public.orders;
create trigger trg_orders_stage_timestamps
  before update on public.orders
  for each row
  execute function public.set_order_stage_timestamps();

-- 4. Trigger to create deduplicated notifications on order events
create or replace function public.notify_on_order_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_type text;
  v_message text;
begin
  if tg_op = 'INSERT' then
    v_event_type := 'order_placed';
    v_message := 'Order ' || new.pickup_code || ' placed! We will notify you once the restaurant accepts it.';
  elsif tg_op = 'UPDATE' and new.order_status is distinct from old.order_status then
    case new.order_status
      when 'confirmed' then
        v_event_type := 'order_confirmed';
        v_message := 'Restaurant accepted your order ' || new.pickup_code || '.';
      when 'preparing' then
        v_event_type := 'order_preparing';
        v_message := 'Your order ' || new.pickup_code || ' is now being prepared.';
      when 'ready_for_pickup' then
        v_event_type := 'order_ready';
        v_message := 'Your food is ready! Please collect order ' || new.pickup_code || ' from the CampusBite pickup hub.';
      when 'picked_up' then
        v_event_type := 'order_collected';
        v_message := 'Order ' || new.pickup_code || ' has been collected. Enjoy your meal!';
      when 'cancelled' then
        v_event_type := 'order_cancelled';
        v_message := 'Order ' || new.pickup_code || ' has been cancelled.';
      else
        return new;
    end case;
  else
    return new;
  end if;

  insert into public.notifications (user_id, order_id, event_type, message, is_read)
  values (new.student_id, new.id, v_event_type, v_message, false)
  on conflict (user_id, order_id, event_type)
    where order_id is not null and event_type is not null
  do nothing;

  return new;
end;
$$;

drop trigger if exists trg_orders_notify_insert on public.orders;
create trigger trg_orders_notify_insert
  after insert on public.orders
  for each row
  execute function public.notify_on_order_event();

drop trigger if exists trg_orders_notify_update on public.orders;
create trigger trg_orders_notify_update
  after update of order_status on public.orders
  for each row
  execute function public.notify_on_order_event();

-- 5. Safe student order cancellation RPC (only before 'preparing', restores slot capacity)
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

  return v_updated;
end;
$$;

-- 6. Extended order read RPCs including items & timeline timestamps
create or replace function public.get_student_orders_full(p_student_id uuid)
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
  join public.pickup_slots ps on ps.id = o.pickup_slot_id
  where o.student_id = p_student_id;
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
    'created_at', o.created_at,
    'confirmed_at', o.confirmed_at,
    'preparing_at', o.preparing_at,
    'ready_at', o.ready_at,
    'picked_up_at', o.picked_up_at,
    'cancelled_at', o.cancelled_at,
    'cancellation_reason', o.cancellation_reason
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

-- 7. Notification RPCs scoped to user_id
create or replace function public.get_student_notifications(p_user_id uuid)
returns setof public.notifications
language sql
stable
security definer
set search_path = public
as $$
  select *
  from public.notifications
  where user_id = p_user_id
  order by created_at desc
  limit 30;
$$;

create or replace function public.mark_notification_read(
  p_notification_id uuid,
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.notifications
  set is_read = true
  where id = p_notification_id
    and user_id = p_user_id;
  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$$;

create or replace function public.mark_all_notifications_read(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.notifications
  set is_read = true
  where user_id = p_user_id
    and is_read = false;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

grant execute on function public.cancel_student_order(uuid, uuid, text) to anon, authenticated;
grant execute on function public.get_student_orders_full(uuid) to anon, authenticated;
grant execute on function public.get_student_notifications(uuid) to anon, authenticated;
grant execute on function public.mark_notification_read(uuid, uuid) to anon, authenticated;
grant execute on function public.mark_all_notifications_read(uuid) to anon, authenticated;

-- 8. Enable Supabase Realtime on orders & notifications if publication exists
do $$
begin
  alter publication supabase_realtime add table public.orders;
exception when others then
  null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when others then
  null;
end $$;
