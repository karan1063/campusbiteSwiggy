-- ============================================================================
-- CampusBite Phase 14: Smart Campus Operations & Decision Intelligence
-- Pure read-only analytical RPCs + supporting indexes.
-- Never mutates order status, prices, slot capacity, or partner assignments.
-- ============================================================================

create index if not exists idx_orders_batching_lookup
  on public.orders(restaurant_id, pickup_slot_id, order_status)
  where order_status in ('pending', 'confirmed', 'preparing');

create index if not exists idx_orders_created_at_date
  on public.orders(created_at desc);

-- 1. Smart Order Batching Engine (compatible restaurant + slot + fulfilment + zone)
create or replace function public.get_smart_order_batches(
  p_restaurant_id uuid default null
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with active_orders as (
    select
      o.id as order_id,
      o.pickup_code,
      o.restaurant_id,
      r.name as restaurant_name,
      o.pickup_slot_id,
      ps.pickup_date,
      ps.start_time,
      ps.end_time,
      o.fulfilment_type,
      case
        when o.fulfilment_type = 'delivery'
          then coalesce(nullif(trim(split_part(coalesce(o.delivery_address, ''), ',', 1)), ''), 'Campus Delivery')
        else 'Campus Pickup Hub'
      end as destination_zone,
      coalesce((select sum(oi.quantity) from public.order_items oi where oi.order_id = o.id), 1)::integer as item_count
    from public.orders o
    join public.restaurants r on r.id = o.restaurant_id
    join public.pickup_slots ps on ps.id = o.pickup_slot_id
    where o.order_status in ('pending', 'confirmed', 'preparing')
      and (p_restaurant_id is null or o.restaurant_id = p_restaurant_id)
  ),
  grouped as (
    select
      restaurant_id,
      restaurant_name,
      pickup_slot_id,
      pickup_date,
      start_time,
      end_time,
      fulfilment_type,
      destination_zone,
      count(*)::integer as order_count,
      sum(item_count)::integer as total_items,
      least(60, 10 + (sum(item_count)::integer * 3)) as estimated_prep_minutes,
      jsonb_agg(pickup_code order by pickup_code asc) as pickup_codes,
      jsonb_agg(order_id order by pickup_code asc) as order_ids
    from active_orders
    group by
      restaurant_id,
      restaurant_name,
      pickup_slot_id,
      pickup_date,
      start_time,
      end_time,
      fulfilment_type,
      destination_zone
    having count(*) >= 2
  )
  select coalesce(
    jsonb_agg(row_to_json(g) order by g.pickup_date asc, g.start_time asc, g.order_count desc),
    '[]'::jsonb
  )
  from grouped g;
$$;

-- 2. Demand Prediction & Baseline Forecasting Insights
create or replace function public.get_demand_intelligence(
  p_days integer default 30
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with window_orders as (
    select o.*, ps.pickup_date, ps.start_time
    from public.orders o
    join public.pickup_slots ps on ps.id = o.pickup_slot_id
    where o.created_at >= now() - make_interval(days => greatest(1, least(p_days, 365)))
      and o.order_status <> 'cancelled'
  ),
  counts as (
    select
      count(*)::integer as total_orders,
      count(distinct created_at::date)::integer as active_days
    from window_orders
  )
  select jsonb_build_object(
    'lookback_days', greatest(1, least(p_days, 365)),
    'total_historical_orders', (select total_orders from counts),
    'data_sufficiency', (
      select case
        when total_orders < 5 then 'INSUFFICIENT_DATA'
        when total_orders < 25 then 'LOW_CONFIDENCE'
        else 'BASELINE_READY'
      end from counts
    ),
    'baseline_forecast', (
      select jsonb_build_object(
        'method', 'Simple Historical Daily Average (Baseline)',
        'avg_daily_orders', round(total_orders::numeric / greatest(1, active_days), 1),
        'expected_next_day_orders', ceil(total_orders::numeric / greatest(1, active_days))::integer,
        'recommended_prep_capacity', greatest(10, ceil((total_orders::numeric / greatest(1, active_days)) * 1.25)::integer)
      ) from counts
    ),
    'popular_restaurants', coalesce((
      select jsonb_agg(row_to_json(pr))
      from (
        select
          r.id as restaurant_id,
          r.name as restaurant_name,
          count(wo.id)::integer as order_count,
          coalesce(sum(wo.total_amount), 0) as simulated_revenue
        from window_orders wo
        join public.restaurants r on r.id = wo.restaurant_id
        group by r.id, r.name
        order by order_count desc
        limit 8
      ) pr
    ), '[]'::jsonb),
    'popular_menu_items', coalesce((
      select jsonb_agg(row_to_json(pm))
      from (
        select
          mi.id as menu_item_id,
          mi.name as item_name,
          r.name as restaurant_name,
          sum(oi.quantity)::integer as total_quantity
        from public.order_items oi
        join window_orders wo on wo.id = oi.order_id
        join public.menu_items mi on mi.id = oi.menu_item_id
        join public.restaurants r on r.id = mi.restaurant_id
        group by mi.id, mi.name, r.name
        order by total_quantity desc
        limit 10
      ) pm
    ), '[]'::jsonb),
    'peak_pickup_slots', coalesce((
      select jsonb_agg(row_to_json(pk))
      from (
        select
          left(wo.start_time::text, 5) as slot_start,
          count(*)::integer as order_count
        from window_orders wo
        group by left(wo.start_time::text, 5)
        order by order_count desc
        limit 6
      ) pk
    ), '[]'::jsonb),
    'weekday_vs_weekend', jsonb_build_object(
      'weekday_orders', (select count(*)::integer from window_orders where extract(dow from created_at) between 1 and 5),
      'weekend_orders', (select count(*)::integer from window_orders where extract(dow from created_at) in (0, 6))
    ),
    'subscription_demand', jsonb_build_object(
      'active_subscriptions', (select count(*)::integer from public.subscriptions where status = 'active'),
      'upcoming_7d_meals', (
        select count(*)::integer from public.subscription_meals
        where meal_status = 'scheduled'
          and meal_date between current_date and current_date + 7
      )
    ),
    'group_order_trends', jsonb_build_object(
      'total_groups', (select count(*)::integer from public.group_orders),
      'active_or_submitted_groups', (
        select count(*)::integer from public.group_orders
        where status in ('open', 'closing', 'locked', 'submitted', 'preparing', 'ready_for_pickup')
      ),
      'avg_participants', coalesce((
        select round(avg(cnt), 1)
        from (
          select count(*) as cnt from public.group_members group by group_order_id
        ) sub
      ), 0)
    )
  );
$$;

-- 3. Smart Pickup Slot Capacity Recommendations (advisory only)
create or replace function public.get_smart_slot_recommendations()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'slot_id', ps.id,
        'pickup_date', ps.pickup_date,
        'start_time', ps.start_time,
        'end_time', ps.end_time,
        'capacity', ps.capacity,
        'current_bookings', ps.current_bookings,
        'remaining_capacity', greatest(0, ps.capacity - ps.current_bookings),
        'utilization_pct', round((ps.current_bookings::numeric * 100.0) / greatest(1, ps.capacity), 1),
        'demand_flag', case
          when ps.current_bookings >= ps.capacity then 'FULL'
          when (ps.current_bookings::numeric / greatest(1, ps.capacity)) >= 0.75 then 'HIGH_DEMAND'
          when ps.pickup_date = current_date and (ps.current_bookings::numeric / greatest(1, ps.capacity)) < 0.15 then 'UNDERUTILIZED'
          else 'NORMAL'
        end,
        'suggested_capacity', case
          when ps.current_bookings >= ps.capacity or (ps.current_bookings::numeric / greatest(1, ps.capacity)) >= 0.75
            then ps.capacity + 10
          else ps.capacity
        end
      )
      order by ps.pickup_date asc, ps.start_time asc
    ),
    '[]'::jsonb
  )
  from public.pickup_slots ps
  where ps.pickup_date >= current_date
    and ps.is_active = true
  limit 24;
$$;

-- 4. Restaurant Preparation Intelligence (owner-isolated)
create or replace function public.get_restaurant_prep_intelligence(
  p_owner_id uuid,
  p_restaurant_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_is_owner boolean;
  v_avg_prep numeric;
  v_sample_count integer;
begin
  select exists(
    select 1 from public.restaurants
    where id = p_restaurant_id and owner_id = p_owner_id
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'Access denied to restaurant intelligence.' using errcode = '42501';
  end if;

  select
    count(*)::integer,
    round(avg(extract(epoch from (ready_at - preparing_at)) / 60.0), 1)
  into v_sample_count, v_avg_prep
  from public.orders
  where restaurant_id = p_restaurant_id
    and preparing_at is not null
    and ready_at is not null
    and ready_at > preparing_at;

  return jsonb_build_object(
    'restaurant_id', p_restaurant_id,
    'pending_orders', (select count(*)::integer from public.orders where restaurant_id = p_restaurant_id and order_status in ('pending', 'confirmed')),
    'preparing_orders', (select count(*)::integer from public.orders where restaurant_id = p_restaurant_id and order_status = 'preparing'),
    'ready_orders', (select count(*)::integer from public.orders where restaurant_id = p_restaurant_id and order_status = 'ready_for_pickup'),
    'active_group_orders', (select count(*)::integer from public.group_orders where restaurant_id = p_restaurant_id and status in ('submitted', 'preparing', 'ready_for_pickup')),
    'due_subscription_meals_today', (
      select count(*)::integer
      from public.subscription_meals sm
      join public.subscriptions s on s.id = sm.subscription_id
      where s.restaurant_id = p_restaurant_id
        and s.status = 'active'
        and sm.meal_date = current_date
        and sm.meal_status = 'scheduled'
    ),
    'prep_history_samples', coalesce(v_sample_count, 0),
    'estimated_avg_prep_minutes', case
      when coalesce(v_sample_count, 0) >= 3 and v_avg_prep is not null then greatest(5, v_avg_prep)
      else 15
    end,
    'prep_estimate_source', case
      when coalesce(v_sample_count, 0) >= 3 then 'HISTORICAL_AVERAGE'
      else 'BASELINE_ESTIMATE'
    end,
    'priority_queue', coalesce((
      select jsonb_agg(row_to_json(pq))
      from (
        select
          o.id as order_id,
          o.pickup_code,
          o.order_status,
          o.fulfilment_type,
          ps.pickup_date,
          ps.start_time,
          o.created_at
        from public.orders o
        join public.pickup_slots ps on ps.id = o.pickup_slot_id
        where o.restaurant_id = p_restaurant_id
          and o.order_status in ('pending', 'confirmed', 'preparing')
        order by ps.pickup_date asc, ps.start_time asc, o.created_at asc
        limit 15
      ) pq
    ), '[]'::jsonb)
  );
end;
$$;

-- 5. Admin Operations Intelligence & Smart Recommendations
create or replace function public.get_admin_operations_intelligence(
  p_start_date date default null,
  p_end_date date default null
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with scoped_orders as (
    select * from public.orders o
    where (p_start_date is null or o.created_at::date >= p_start_date)
      and (p_end_date is null or o.created_at::date <= p_end_date)
  ),
  del_stats as (
    select
      count(*)::integer as total_deliveries,
      count(*) filter (where delivery_status = 'delivered_otp_verified')::integer as otp_verified_count,
      count(*) filter (where delivery_status = 'partner_rejected')::integer as partner_rejected_count,
      round(avg(extract(epoch from (delivered_at - assigned_at)) / 60.0) filter (where delivered_at is not null and assigned_at is not null), 1) as avg_delivery_minutes
    from public.order_deliveries
  ),
  partner_loads as (
    select
      dp.id,
      dp.full_name,
      count(od.id) filter (where od.delivery_status not in ('delivered_otp_verified', 'cancelled', 'partner_rejected'))::integer as active_load
    from public.delivery_partners dp
    left join public.order_deliveries od on od.partner_id = dp.id
    where dp.approval_status = 'approved' and dp.is_active = true and dp.is_suspended = false
    group by dp.id, dp.full_name
  )
  select jsonb_build_object(
    'summary', jsonb_build_object(
      'total_orders', (select count(*)::integer from scoped_orders),
      'completed_orders', (select count(*)::integer from scoped_orders where order_status = 'picked_up'),
      'cancelled_orders', (select count(*)::integer from scoped_orders where order_status = 'cancelled'),
      'cancellation_rate_pct', coalesce((
        select round((count(*) filter (where order_status = 'cancelled')::numeric * 100.0) / nullif(count(*), 0), 1)
        from scoped_orders
      ), 0),
      'gross_order_value', coalesce((select sum(total_amount) from scoped_orders where order_status <> 'cancelled'), 0),
      'simulated_paid_total', coalesce((select sum(total_amount) from scoped_orders where payment_status = 'paid' and order_status <> 'cancelled'), 0),
      'pickup_orders', (select count(*)::integer from scoped_orders where fulfilment_type = 'pickup'),
      'delivery_orders', (select count(*)::integer from scoped_orders where fulfilment_type = 'delivery')
    ),
    'delivery_performance', (select row_to_json(ds) from del_stats ds),
    'partner_loads', coalesce((select jsonb_agg(row_to_json(pl) order by pl.active_load desc) from partner_loads pl), '[]'::jsonb),
    'recommendations', (
      select jsonb_build_array(
        jsonb_build_object(
          'id', 'rec-high-demand-rest',
          'category', 'Restaurant Demand',
          'title', coalesce((
            select 'High demand at ' || r.name || ' (' || count(o.id) || ' orders)'
            from scoped_orders o join public.restaurants r on r.id = o.restaurant_id
            where o.order_status <> 'cancelled'
            group by r.id, r.name order by count(o.id) desc limit 1
          ), 'No dominant restaurant demand yet'),
          'reason', 'Ranked from actual non-cancelled order volume in the selected window.',
          'advisory_only', true
        ),
        jsonb_build_object(
          'id', 'rec-slot-capacity',
          'category', 'Pickup Slot Capacity',
          'title', coalesce((
            select 'Slot ' || ps.pickup_date || ' ' || left(ps.start_time::text, 5) || ' at ' || round((ps.current_bookings::numeric * 100.0) / greatest(1, ps.capacity), 0) || '% capacity'
            from public.pickup_slots ps
            where ps.pickup_date >= current_date and ps.is_active = true
              and (ps.current_bookings::numeric / greatest(1, ps.capacity)) >= 0.75
            order by ps.current_bookings desc limit 1
          ), 'All upcoming pickup slots have healthy remaining capacity'),
          'reason', 'Flagged when current_bookings / capacity >= 75%. Capacity changes require admin confirmation.',
          'advisory_only', true
        ),
        jsonb_build_object(
          'id', 'rec-partner-balance',
          'category', 'Delivery Partner Workload',
          'title', (
            select case
              when (max(active_load) - min(active_load)) >= 2
                then 'Workload imbalance detected (max ' || max(active_load) || ' vs min ' || min(active_load) || ' active orders)'
              else 'Active delivery partner workload is balanced'
            end
            from partner_loads
          ),
          'reason', 'Compares active non-completed deliveries across approved active partners.',
          'advisory_only', true
        )
      )
    )
  );
$$;

grant execute on function public.get_smart_order_batches(uuid) to anon, authenticated;
grant execute on function public.get_demand_intelligence(integer) to anon, authenticated;
grant execute on function public.get_smart_slot_recommendations() to anon, authenticated;
grant execute on function public.get_restaurant_prep_intelligence(uuid, uuid) to anon, authenticated;
grant execute on function public.get_admin_operations_intelligence(date, date) to anon, authenticated;
