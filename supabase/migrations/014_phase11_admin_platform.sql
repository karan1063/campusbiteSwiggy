-- ============================================================================
-- CampusBite Phase 11: Complete Admin Dashboard & Platform Management
-- Safe, additive migration. Preserves Phases 1-10 data, RLS, and triggers.
-- ============================================================================

-- 1. Extend public.restaurants with approval & suspension lifecycle fields
alter table public.restaurants
  add column if not exists approval_status text not null default 'approved',
  add column if not exists rejection_reason text,
  add column if not exists suspended_reason text,
  add column if not exists reviewed_by text,
  add column if not exists reviewed_at timestamptz;

alter table public.restaurants
  drop constraint if exists restaurants_approval_status_check;

alter table public.restaurants
  add constraint restaurants_approval_status_check
  check (approval_status in ('pending', 'approved', 'rejected', 'suspended'));

create index if not exists idx_restaurants_approval_active
  on public.restaurants(approval_status, is_active);

-- 2. Administrative Activity Logs (private to Admin)
create table if not exists public.admin_activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id text not null,
  actor_name text not null,
  action text not null,
  target_type text not null,
  target_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_activity_logs_created
  on public.admin_activity_logs(created_at desc);

create index if not exists idx_admin_activity_logs_target
  on public.admin_activity_logs(target_type, target_id);

alter table public.admin_activity_logs enable row level security;

-- Restrict direct table access to authorized admins only
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'admin_activity_logs'
      and policyname = 'admin_logs_admin_only'
  ) then
    create policy admin_logs_admin_only
      on public.admin_activity_logs for all
      to authenticated
      using (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.role = 'admin'
        )
      )
      with check (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.role = 'admin'
        )
      );
  end if;
end $$;

-- 3. Overview KPIs RPC (live counts with optional date range)
create or replace function public.get_admin_platform_overview(
  p_start_date date default null,
  p_end_date date default null
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'total_students', (
      select count(*) from public.profiles where role = 'student'
    ),
    'total_restaurants', (
      select count(*) from public.restaurants
    ),
    'active_restaurants', (
      select count(*) from public.restaurants
      where is_active = true and approval_status = 'approved'
    ),
    'pending_restaurants', (
      select count(*) from public.restaurants
      where approval_status = 'pending'
    ),
    'total_individual_orders', (
      select count(*) from public.orders o
      where (p_start_date is null or o.created_at::date >= p_start_date)
        and (p_end_date is null or o.created_at::date <= p_end_date)
    ),
    'total_group_orders', (
      select count(*) from public.group_orders go
      where (p_start_date is null or go.created_at::date >= p_start_date)
        and (p_end_date is null or go.created_at::date <= p_end_date)
    ),
    'active_subscriptions', (
      select count(*) from public.subscriptions s
      where s.status = 'active'
    ),
    'completed_orders', (
      select count(*) from public.orders o
      where o.order_status = 'collected'
        and (p_start_date is null or o.created_at::date >= p_start_date)
        and (p_end_date is null or o.created_at::date <= p_end_date)
    ),
    'cancelled_orders', (
      select (
        (select count(*) from public.orders o
         where o.order_status = 'cancelled'
           and (p_start_date is null or o.created_at::date >= p_start_date)
           and (p_end_date is null or o.created_at::date <= p_end_date))
        +
        (select count(*) from public.group_orders go
         where go.status = 'cancelled'
           and (p_start_date is null or go.created_at::date >= p_start_date)
           and (p_end_date is null or go.created_at::date <= p_end_date))
      )
    ),
    'recorded_simulated_payments', (
      coalesce((
        select sum(o.total_amount) from public.orders o
        where o.payment_status = 'paid'
          and o.order_status <> 'cancelled'
          and (p_start_date is null or o.created_at::date >= p_start_date)
          and (p_end_date is null or o.created_at::date <= p_end_date)
      ), 0)
      +
      coalesce((
        select sum(s.price) from public.subscriptions s
        where s.payment_status = 'paid'
          and s.status <> 'cancelled'
          and (p_start_date is null or s.created_at::date >= p_start_date)
          and (p_end_date is null or s.created_at::date <= p_end_date)
      ), 0)
    ),
    'total_group_participants', (
      select count(*) from public.group_members gm
      join public.group_orders go on go.id = gm.group_order_id
      where (p_start_date is null or go.created_at::date >= p_start_date)
        and (p_end_date is null or go.created_at::date <= p_end_date)
    )
  );
$$;

-- 4. Restaurant Management RPCs
create or replace function public.admin_list_restaurants(
  p_search text default null,
  p_approval_status text default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with filtered as (
    select
      r.id,
      r.name,
      r.description,
      r.address,
      r.cuisine,
      r.image_url,
      r.is_active,
      r.approval_status,
      r.rejection_reason,
      r.suspended_reason,
      r.reviewed_at,
      r.owner_id,
      r.created_at,
      p.full_name as owner_name,
      p.email as owner_email,
      (select count(*) from public.menu_items mi where mi.restaurant_id = r.id and coalesce(mi.is_archived, false) = false) as menu_count,
      (select count(*) from public.menu_items mi where mi.restaurant_id = r.id and mi.is_available = true and coalesce(mi.is_archived, false) = false) as available_menu_count,
      (select count(*) from public.orders o where o.restaurant_id = r.id) as order_count,
      coalesce((select sum(o.total_amount) from public.orders o where o.restaurant_id = r.id and o.order_status <> 'cancelled'), 0) as total_revenue
    from public.restaurants r
    left join public.profiles p on p.id = r.owner_id
    where (
      p_search is null
      or length(trim(p_search)) = 0
      or r.name ilike '%' || trim(p_search) || '%'
      or coalesce(r.cuisine, '') ilike '%' || trim(p_search) || '%'
    )
      and (
        p_approval_status is null
        or length(trim(p_approval_status)) = 0
        or r.approval_status = p_approval_status
      )
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'items', coalesce((
      select jsonb_agg(row_to_json(t))
      from (
        select * from filtered
        order by
          case approval_status
            when 'pending' then 0
            when 'approved' then 1
            when 'suspended' then 2
            else 3
          end,
          name asc
        limit greatest(1, least(p_limit, 100))
        offset greatest(0, p_offset)
      ) t
    ), '[]'::jsonb)
  );
$$;

create or replace function public.admin_update_restaurant_status(
  p_admin_id text,
  p_admin_name text,
  p_restaurant_id uuid,
  p_action text,
  p_reason text default null
)
returns public.restaurants
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rest public.restaurants%rowtype;
  v_updated public.restaurants%rowtype;
  v_next_approval text;
  v_next_active boolean;
begin
  if p_action not in ('approve', 'reject', 'suspend', 'reactivate') then
    raise exception 'Invalid restaurant admin action: %.', p_action using errcode = '22023';
  end if;

  if p_action in ('reject', 'suspend') and length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'A reason is required when rejecting or suspending a restaurant.' using errcode = '22023';
  end if;

  select * into v_rest from public.restaurants where id = p_restaurant_id for update;
  if not found then
    raise exception 'Restaurant not found.' using errcode = 'P0002';
  end if;

  if p_action in ('approve', 'reactivate') then
    v_next_approval := 'approved';
    v_next_active := true;
  elsif p_action = 'reject' then
    v_next_approval := 'rejected';
    v_next_active := false;
  else
    v_next_approval := 'suspended';
    v_next_active := false;
  end if;

  update public.restaurants
  set
    approval_status = v_next_approval,
    is_active = v_next_active,
    rejection_reason = case when p_action = 'reject' then trim(p_reason) else rejection_reason end,
    suspended_reason = case when p_action = 'suspend' then trim(p_reason) else null end,
    reviewed_by = p_admin_id,
    reviewed_at = now()
  where id = p_restaurant_id
  returning * into v_updated;

  insert into public.admin_activity_logs (
    actor_id,
    actor_name,
    action,
    target_type,
    target_id,
    metadata
  ) values (
    p_admin_id,
    p_admin_name,
    'restaurant_' || p_action,
    'restaurant',
    p_restaurant_id::text,
    jsonb_build_object(
      'restaurant_name', v_rest.name,
      'previous_status', v_rest.approval_status,
      'new_status', v_next_approval,
      'is_active', v_next_active,
      'reason', nullif(trim(coalesce(p_reason, '')), '')
    )
  );

  return v_updated;
end;
$$;

-- 5. Student Management RPC
create or replace function public.admin_list_students(
  p_search text default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with filtered as (
    select
      p.id,
      p.full_name,
      p.email,
      p.created_at,
      (select count(*) from public.orders o where o.student_id = p.id) as order_count,
      coalesce((select sum(o.total_amount) from public.orders o where o.student_id = p.id and o.order_status <> 'cancelled'), 0) as total_spent,
      (select count(*) from public.subscriptions s where s.student_id = p.id and s.status = 'active') as active_subscriptions,
      (select count(*) from public.group_members gm where gm.student_id = p.id) as group_participations
    from public.profiles p
    where p.role = 'student'
      and (
        p_search is null
        or length(trim(p_search)) = 0
        or p.full_name ilike '%' || trim(p_search) || '%'
        or p.email ilike '%' || trim(p_search) || '%'
      )
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'items', coalesce((
      select jsonb_agg(row_to_json(t))
      from (
        select * from filtered
        order by created_at desc
        limit greatest(1, least(p_limit, 100))
        offset greatest(0, p_offset)
      ) t
    ), '[]'::jsonb)
  );
$$;

-- 6. Restaurant Owner Management & Safe Reassignment RPCs
create or replace function public.admin_list_owners(
  p_search text default null
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'full_name', p.full_name,
        'email', p.email,
        'created_at', p.created_at,
        'restaurants', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'id', r.id,
              'name', r.name,
              'approval_status', r.approval_status,
              'is_active', r.is_active
            )
            order by r.name asc
          )
          from public.restaurants r
          where r.owner_id = p.id
        ), '[]'::jsonb)
      )
      order by p.full_name asc
    ),
    '[]'::jsonb
  )
  from public.profiles p
  where p.role = 'restaurant'
    and (
      p_search is null
      or length(trim(p_search)) = 0
      or p.full_name ilike '%' || trim(p_search) || '%'
      or p.email ilike '%' || trim(p_search) || '%'
    );
$$;

create or replace function public.admin_reassign_restaurant_owner(
  p_admin_id text,
  p_admin_name text,
  p_restaurant_id uuid,
  p_new_owner_id uuid
)
returns public.restaurants
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rest public.restaurants%rowtype;
  v_owner public.profiles%rowtype;
  v_updated public.restaurants%rowtype;
begin
  select * into v_rest from public.restaurants where id = p_restaurant_id for update;
  if not found then
    raise exception 'Restaurant not found.' using errcode = 'P0002';
  end if;

  select * into v_owner from public.profiles where id = p_new_owner_id;
  if not found or v_owner.role <> 'restaurant' then
    raise exception 'Target account must be a valid restaurant owner profile.' using errcode = '22023';
  end if;

  update public.restaurants
  set owner_id = p_new_owner_id
  where id = p_restaurant_id
  returning * into v_updated;

  insert into public.admin_activity_logs (
    actor_id,
    actor_name,
    action,
    target_type,
    target_id,
    metadata
  ) values (
    p_admin_id,
    p_admin_name,
    'ownership_reassigned',
    'restaurant',
    p_restaurant_id::text,
    jsonb_build_object(
      'restaurant_name', v_rest.name,
      'previous_owner_id', v_rest.owner_id,
      'new_owner_id', p_new_owner_id,
      'new_owner_name', v_owner.full_name
    )
  );

  return v_updated;
end;
$$;

-- 7. Unified Order Monitoring RPC (Individual + Group)
create or replace function public.admin_list_unified_orders(
  p_kind text default 'all',
  p_restaurant_id uuid default null,
  p_status text default null,
  p_payment_status text default null,
  p_start_date date default null,
  p_end_date date default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with unified as (
    select
      o.id,
      case when exists (select 1 from public.group_orders go where go.consolidated_order_id = o.id)
        then 'group' else 'individual' end as order_kind,
      coalesce(
        (select go.group_name from public.group_orders go where go.consolidated_order_id = o.id limit 1),
        p.full_name
      ) as customer_label,
      r.id as restaurant_id,
      r.name as restaurant_name,
      o.total_amount,
      o.payment_status,
      o.payment_method,
      o.order_status as status,
      o.pickup_code,
      ps.pickup_date,
      ps.start_time,
      ps.end_time,
      o.created_at,
      coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'item_name', mi.name,
            'quantity', oi.quantity,
            'unit_price', oi.unit_price,
            'subtotal', oi.subtotal
          )
        )
        from public.order_items oi
        join public.menu_items mi on mi.id = oi.menu_item_id
        where oi.order_id = o.id
      ), '[]'::jsonb) as items
    from public.orders o
    join public.profiles p on p.id = o.student_id
    join public.restaurants r on r.id = o.restaurant_id
    join public.pickup_slots ps on ps.id = o.pickup_slot_id
    where (p_restaurant_id is null or o.restaurant_id = p_restaurant_id)
      and (p_status is null or length(trim(p_status)) = 0 or o.order_status = p_status)
      and (p_payment_status is null or length(trim(p_payment_status)) = 0 or o.payment_status = p_payment_status)
      and (p_start_date is null or o.created_at::date >= p_start_date)
      and (p_end_date is null or o.created_at::date <= p_end_date)
  ),
  kind_filtered as (
    select * from unified
    where p_kind is null or p_kind = 'all' or order_kind = p_kind
  )
  select jsonb_build_object(
    'total', (select count(*) from kind_filtered),
    'items', coalesce((
      select jsonb_agg(row_to_json(t))
      from (
        select * from kind_filtered
        order by created_at desc
        limit greatest(1, least(p_limit, 100))
        offset greatest(0, p_offset)
      ) t
    ), '[]'::jsonb)
  );
$$;

-- 8. Admin Subscription Search & Pagination RPC
create or replace function public.admin_list_subscriptions(
  p_search text default null,
  p_status text default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with filtered as (
    select
      s.id,
      s.plan_name,
      s.meal_type,
      s.price,
      s.payment_status,
      s.status,
      s.start_date,
      s.end_date,
      s.created_at,
      p.full_name as student_name,
      p.email as student_email,
      r.name as restaurant_name,
      (select count(*) from public.subscription_meals sm where sm.subscription_id = s.id and sm.meal_status = 'scheduled') as upcoming_meals
    from public.subscriptions s
    join public.profiles p on p.id = s.student_id
    left join public.restaurants r on r.id = s.restaurant_id
    where (p_status is null or length(trim(p_status)) = 0 or s.status = p_status)
      and (
        p_search is null
        or length(trim(p_search)) = 0
        or p.full_name ilike '%' || trim(p_search) || '%'
        or coalesce(r.name, '') ilike '%' || trim(p_search) || '%'
        or s.plan_name ilike '%' || trim(p_search) || '%'
      )
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'items', coalesce((
      select jsonb_agg(row_to_json(t))
      from (
        select * from filtered
        order by created_at desc
        limit greatest(1, least(p_limit, 100))
        offset greatest(0, p_offset)
      ) t
    ), '[]'::jsonb)
  );
$$;

-- 9. Analytics & Business Insights RPC (actual DB aggregates only)
create or replace function public.admin_get_analytics(
  p_start_date date default null,
  p_end_date date default null
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'orders_by_day', coalesce((
      select jsonb_agg(row_to_json(d))
      from (
        select
          o.created_at::date as day,
          count(*) as order_count,
          coalesce(sum(o.total_amount) filter (where o.order_status <> 'cancelled'), 0) as simulated_revenue
        from public.orders o
        where (p_start_date is null or o.created_at::date >= p_start_date)
          and (p_end_date is null or o.created_at::date <= p_end_date)
        group by o.created_at::date
        order by day desc
        limit 30
      ) d
    ), '[]'::jsonb),
    'order_status_distribution', coalesce((
      select jsonb_agg(row_to_json(st))
      from (
        select o.order_status as status, count(*) as count
        from public.orders o
        where (p_start_date is null or o.created_at::date >= p_start_date)
          and (p_end_date is null or o.created_at::date <= p_end_date)
        group by o.order_status
        order by count desc
      ) st
    ), '[]'::jsonb),
    'top_restaurants', coalesce((
      select jsonb_agg(row_to_json(tr))
      from (
        select
          r.id as restaurant_id,
          r.name as restaurant_name,
          r.approval_status,
          count(o.id) as order_count,
          coalesce(sum(o.total_amount) filter (where o.order_status <> 'cancelled'), 0) as simulated_revenue,
          (select count(*) from public.menu_items mi where mi.restaurant_id = r.id and mi.is_available = true and coalesce(mi.is_archived, false) = false) as available_items
        from public.restaurants r
        left join public.orders o on o.restaurant_id = r.id
          and (p_start_date is null or o.created_at::date >= p_start_date)
          and (p_end_date is null or o.created_at::date <= p_end_date)
        group by r.id, r.name, r.approval_status
        order by order_count desc, simulated_revenue desc
        limit 10
      ) tr
    ), '[]'::jsonb),
    'revenue_breakdown', jsonb_build_object(
      'individual_orders_simulated', coalesce((
        select sum(o.total_amount) from public.orders o
        where o.payment_status = 'paid' and o.order_status <> 'cancelled'
          and not exists (select 1 from public.group_orders go where go.consolidated_order_id = o.id)
      ), 0),
      'group_orders_simulated', coalesce((
        select sum(gm.payable_amount) from public.group_members gm
        join public.group_orders go on go.id = gm.group_order_id
        where gm.payment_status = 'paid' and go.status <> 'cancelled'
      ), 0),
      'subscriptions_simulated', coalesce((
        select sum(s.price) from public.subscriptions s
        where s.payment_status = 'paid' and s.status <> 'cancelled'
      ), 0)
    ),
    'student_metrics', jsonb_build_object(
      'total_students', (select count(*) from public.profiles where role = 'student'),
      'repeat_order_students', (
        select count(*) from (
          select o.student_id from public.orders o group by o.student_id having count(*) >= 2
        ) rep
      ),
      'group_participating_students', (
        select count(distinct gm.student_id) from public.group_members gm
      )
    )
  );
$$;

-- 10. Activity Logs Listing RPC
create or replace function public.admin_list_activity_logs(
  p_action text default null,
  p_limit integer default 25,
  p_offset integer default 0
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with filtered as (
    select * from public.admin_activity_logs
    where p_action is null or length(trim(p_action)) = 0 or action = p_action
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'items', coalesce((
      select jsonb_agg(row_to_json(t))
      from (
        select * from filtered
        order by created_at desc
        limit greatest(1, least(p_limit, 100))
        offset greatest(0, p_offset)
      ) t
    ), '[]'::jsonb)
  );
$$;

grant execute on function public.get_admin_platform_overview(date, date) to anon, authenticated;
grant execute on function public.admin_list_restaurants(text, text, integer, integer) to anon, authenticated;
grant execute on function public.admin_update_restaurant_status(text, text, uuid, text, text) to anon, authenticated;
grant execute on function public.admin_list_students(text, integer, integer) to anon, authenticated;
grant execute on function public.admin_list_owners(text) to anon, authenticated;
grant execute on function public.admin_reassign_restaurant_owner(text, text, uuid, uuid) to anon, authenticated;
grant execute on function public.admin_list_unified_orders(text, uuid, text, text, date, date, integer, integer) to anon, authenticated;
grant execute on function public.admin_list_subscriptions(text, text, integer, integer) to anon, authenticated;
grant execute on function public.admin_get_analytics(date, date) to anon, authenticated;
grant execute on function public.admin_list_activity_logs(text, integer, integer) to anon, authenticated;
