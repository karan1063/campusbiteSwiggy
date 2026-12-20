-- CampusBite Migration 012: Phase 9 Monthly Dabba Subscription System
-- Safe, additive, non-destructive migration.

-- 1. Create subscription_plans table (restaurant-wise plans)
create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  description text not null default '',
  meal_type text not null check (meal_type in ('lunch', 'dinner', 'lunch_and_dinner')),
  duration_days integer not null check (duration_days in (7, 14, 30)),
  meals_per_week integer not null check (meals_per_week > 0 and meals_per_week <= 14),
  meals_included integer not null check (meals_included > 0),
  price numeric(10, 2) not null check (price > 0),
  supported_options text not null default 'Standard Campus Dabba',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subscription_plans_restaurant
  on public.subscription_plans(restaurant_id, is_active);

-- 2. Extend public.subscriptions safely
alter table public.subscriptions
  add column if not exists restaurant_id uuid references public.restaurants(id) on delete restrict,
  add column if not exists plan_id uuid references public.subscription_plans(id) on delete restrict,
  add column if not exists pickup_slot_id uuid references public.pickup_slots(id) on delete restrict,
  add column if not exists meal_type text not null default 'lunch'
    check (meal_type in ('lunch', 'dinner', 'lunch_and_dinner')),
  add column if not exists payment_method text not null default 'upi_simulated'
    check (payment_method in ('upi_simulated', 'cash_on_pickup')),
  add column if not exists payment_status text not null default 'paid'
    check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  add column if not exists idempotency_key text,
  add column if not exists paused_at timestamptz,
  add column if not exists pause_until date,
  add column if not exists skip_cutoff_hours integer not null default 3;

create unique index if not exists idx_subscriptions_idempotency_key
  on public.subscriptions(idempotency_key)
  where idempotency_key is not null;

create index if not exists idx_subscriptions_restaurant_status
  on public.subscriptions(restaurant_id, status);

-- 3. Extend public.subscription_meals safely to support lunch & dinner slots
alter table public.subscription_meals
  add column if not exists meal_slot text not null default 'lunch'
    check (meal_slot in ('lunch', 'dinner')),
  add column if not exists pickup_slot_id uuid references public.pickup_slots(id) on delete set null,
  add column if not exists skipped_at timestamptz,
  add column if not exists skip_reason text;

alter table public.subscription_meals
  drop constraint if exists subscription_meals_unique_day;

alter table public.subscription_meals
  add constraint subscription_meals_unique_day_slot
  unique (subscription_id, meal_date, meal_slot);

create index if not exists idx_subscription_meals_date_status
  on public.subscription_meals(meal_date, meal_status);

-- 4. Create subscription_events audit history table
create table if not exists public.subscription_events (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null check (event_type in ('created', 'meal_skipped', 'paused', 'resumed', 'cancelled')),
  details text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_subscription_events_sub
  on public.subscription_events(subscription_id, created_at desc);

-- 5. Enable RLS and Grants on new tables
alter table public.subscription_plans enable row level security;
alter table public.subscription_events enable row level security;

grant select on public.subscription_plans to anon, authenticated;
grant insert, update on public.subscription_plans to authenticated;
grant select, insert on public.subscription_events to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'subscription_plans' and policyname = 'sub_plans_select_active_or_owner'
  ) then
    create policy "sub_plans_select_active_or_owner"
      on public.subscription_plans for select
      using (
        is_active = true
        or public.is_admin()
        or exists (
          select 1 from public.restaurants r
          where r.id = subscription_plans.restaurant_id and r.owner_id = auth.uid()
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'subscription_plans' and policyname = 'sub_plans_manage_owner_or_admin'
  ) then
    create policy "sub_plans_manage_owner_or_admin"
      on public.subscription_plans for all
      using (
        public.is_admin()
        or exists (
          select 1 from public.restaurants r
          where r.id = subscription_plans.restaurant_id and r.owner_id = auth.uid()
        )
      )
      with check (
        public.is_admin()
        or exists (
          select 1 from public.restaurants r
          where r.id = subscription_plans.restaurant_id and r.owner_id = auth.uid()
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'subscription_events' and policyname = 'sub_events_select_related'
  ) then
    create policy "sub_events_select_related"
      on public.subscription_events for select
      using (
        public.is_admin()
        or exists (
          select 1 from public.subscriptions s
          left join public.restaurants r on r.id = s.restaurant_id
          where s.id = subscription_events.subscription_id
            and (s.student_id = auth.uid() or r.owner_id = auth.uid())
        )
      );
  end if;
end $$;

-- 6. Seed initial demo subscription plans for 3 demo restaurants (idempotent)
insert into public.subscription_plans (
  id, restaurant_id, name, description, meal_type, duration_days, meals_per_week, meals_included, price, supported_options, is_active
)
values
  (
    '33333333-3333-4333-8333-333333330101',
    '11111111-1111-4111-8111-111111111101',
    'Monthly Veg Lunch Dabba (Demo)',
    'Daily North Indian thali or rice bowl delivered to CampusBite Pickup Hub for 30 days.',
    'lunch', 30, 7, 30, 2999.00, 'Veg Thali / Rajma Chawal / Paneer Bowl', true
  ),
  (
    '33333333-3333-4333-8333-333333330102',
    '11111111-1111-4111-8111-111111111101',
    'Weekly Lunch + Dinner Combo (Demo)',
    'Two homestyle meals daily for 7 days.',
    'lunch_and_dinner', 7, 14, 14, 1499.00, 'Roti Sabzi + Dal Rice Combo', true
  ),
  (
    '33333333-3333-4333-8333-333333330201',
    '11111111-1111-4111-8111-111111111102',
    'Monthly South Indian Tiffin Plan (Demo)',
    'Fresh dosa, idli sambar, or mini South Indian meals every lunch for 30 days.',
    'lunch', 30, 7, 30, 2499.00, 'Masala Dosa / Idli Vada / Mini Meals', true
  ),
  (
    '33333333-3333-4333-8333-333333330601',
    '11111111-1111-4111-8111-111111111106',
    'Weekly Pizza & Pasta Dinner Plan (Demo)',
    'Evening campus pickup dinner plan for 7 days.',
    'dinner', 7, 7, 7, 1099.00, 'Personal Pizza / Penne Pasta + Garlic Bread', true
  )
on conflict (id) do nothing;

-- 7. Student & Owner & Admin Subscription RPCs
create or replace function public.get_available_subscription_plans()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', sp.id,
        'restaurant_id', sp.restaurant_id,
        'restaurant_name', r.name,
        'restaurant_image', r.image_url,
        'restaurant_cuisine', r.cuisine,
        'name', sp.name,
        'description', sp.description,
        'meal_type', sp.meal_type,
        'duration_days', sp.duration_days,
        'meals_per_week', sp.meals_per_week,
        'meals_included', sp.meals_included,
        'price', sp.price,
        'supported_options', sp.supported_options,
        'is_active', sp.is_active
      )
      order by r.name asc, sp.duration_days desc
    ),
    '[]'::jsonb
  )
  from public.subscription_plans sp
  join public.restaurants r on r.id = sp.restaurant_id
  where sp.is_active = true
    and r.is_active = true;
$$;

create or replace function public.get_owner_subscription_plans(
  p_owner_id uuid,
  p_restaurant_id uuid
)
returns setof public.subscription_plans
language sql
stable
security definer
set search_path = public
as $$
  select sp.*
  from public.subscription_plans sp
  join public.restaurants r on r.id = sp.restaurant_id
  where r.owner_id = p_owner_id
    and sp.restaurant_id = p_restaurant_id
  order by sp.created_at desc;
$$;

create or replace function public.upsert_owner_subscription_plan(
  p_owner_id uuid,
  p_restaurant_id uuid,
  p_plan_id uuid,
  p_name text,
  p_description text,
  p_meal_type text,
  p_duration_days integer,
  p_price numeric,
  p_supported_options text,
  p_is_active boolean
)
returns public.subscription_plans
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_owner boolean;
  v_meals_per_week integer;
  v_meals_included integer;
  v_result public.subscription_plans%rowtype;
begin
  select exists(
    select 1 from public.restaurants
    where id = p_restaurant_id and owner_id = p_owner_id
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'You do not own this restaurant.' using errcode = '42501';
  end if;

  if length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'Plan name is required.' using errcode = '22023';
  end if;

  if p_meal_type not in ('lunch', 'dinner', 'lunch_and_dinner') then
    raise exception 'Invalid meal type.' using errcode = '22023';
  end if;

  if p_duration_days not in (7, 14, 30) then
    raise exception 'Duration must be 7, 14, or 30 days.' using errcode = '22023';
  end if;

  if p_price is null or p_price <= 0 then
    raise exception 'Plan price must be greater than zero.' using errcode = '22023';
  end if;

  v_meals_per_week := case when p_meal_type = 'lunch_and_dinner' then 14 else 7 end;
  v_meals_included := case when p_meal_type = 'lunch_and_dinner' then p_duration_days * 2 else p_duration_days end;

  if p_plan_id is null then
    insert into public.subscription_plans (
      restaurant_id, name, description, meal_type, duration_days,
      meals_per_week, meals_included, price, supported_options, is_active
    )
    values (
      p_restaurant_id, trim(p_name), trim(coalesce(p_description, '')),
      p_meal_type, p_duration_days, v_meals_per_week, v_meals_included,
      round(p_price, 2), coalesce(nullif(trim(p_supported_options), ''), 'Standard Campus Dabba'),
      coalesce(p_is_active, true)
    )
    returning * into v_result;
  else
    update public.subscription_plans sp
    set
      name = trim(p_name),
      description = trim(coalesce(p_description, '')),
      meal_type = p_meal_type,
      duration_days = p_duration_days,
      meals_per_week = v_meals_per_week,
      meals_included = v_meals_included,
      price = round(p_price, 2),
      supported_options = coalesce(nullif(trim(p_supported_options), ''), sp.supported_options),
      is_active = coalesce(p_is_active, sp.is_active),
      updated_at = now()
    from public.restaurants r
    where sp.id = p_plan_id
      and r.id = sp.restaurant_id
      and r.owner_id = p_owner_id
    returning sp.* into v_result;

    if not found then
      raise exception 'Subscription plan not found or access denied.' using errcode = '42501';
    end if;
  end if;

  return v_result;
end;
$$;

-- Helper to generate scheduled meals idempotently for a subscription
create or replace function public.generate_subscription_meals(
  p_subscription_id uuid,
  p_from_date date,
  p_to_date date,
  p_meal_type text,
  p_pickup_slot_id uuid
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_d date;
  v_inserted integer := 0;
begin
  v_d := p_from_date;
  while v_d <= p_to_date loop
    if p_meal_type in ('lunch', 'lunch_and_dinner') then
      insert into public.subscription_meals (subscription_id, meal_date, meal_slot, pickup_slot_id, meal_status)
      values (p_subscription_id, v_d, 'lunch', p_pickup_slot_id, 'scheduled')
      on conflict (subscription_id, meal_date, meal_slot) do nothing;
      if found then v_inserted := v_inserted + 1; end if;
    end if;

    if p_meal_type in ('dinner', 'lunch_and_dinner') then
      insert into public.subscription_meals (subscription_id, meal_date, meal_slot, pickup_slot_id, meal_status)
      values (p_subscription_id, v_d, 'dinner', p_pickup_slot_id, 'scheduled')
      on conflict (subscription_id, meal_date, meal_slot) do nothing;
      if found then v_inserted := v_inserted + 1; end if;
    end if;

    v_d := v_d + 1;
  end loop;
  return v_inserted;
end;
$$;

-- Atomic Student Subscription Booking RPC
create or replace function public.create_student_subscription(
  p_student_id uuid,
  p_plan_id uuid,
  p_pickup_slot_id uuid,
  p_start_date date,
  p_payment_method text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.subscriptions%rowtype;
  v_plan public.subscription_plans%rowtype;
  v_rest public.restaurants%rowtype;
  v_slot public.pickup_slots%rowtype;
  v_end_date date;
  v_payment_status text;
  v_sub public.subscriptions%rowtype;
begin
  if p_student_id is null then
    raise exception 'Student ID is required.' using errcode = '28000';
  end if;

  if p_payment_method not in ('upi_simulated', 'cash_on_pickup') then
    raise exception 'Invalid payment method.' using errcode = '22023';
  end if;

  if p_start_date is null or p_start_date < current_date then
    raise exception 'Start date must be today or a future date.' using errcode = '22023';
  end if;

  if p_idempotency_key is not null and length(trim(p_idempotency_key)) > 0 then
    select * into v_existing
    from public.subscriptions
    where idempotency_key = trim(p_idempotency_key);
    if found then
      return jsonb_build_object(
        'subscription_id', v_existing.id,
        'status', v_existing.status,
        'price', v_existing.price,
        'start_date', v_existing.start_date,
        'end_date', v_existing.end_date
      );
    end if;
  end if;

  select * into v_plan from public.subscription_plans where id = p_plan_id;
  if not found or not v_plan.is_active then
    raise exception 'Selected subscription plan is unavailable.' using errcode = '22023';
  end if;

  select * into v_rest from public.restaurants where id = v_plan.restaurant_id;
  if not found or not v_rest.is_active then
    raise exception 'Participating restaurant is currently inactive.' using errcode = '22023';
  end if;

  select * into v_slot from public.pickup_slots where id = p_pickup_slot_id for update;
  if not found or not v_slot.is_active or v_slot.current_bookings >= v_slot.capacity then
    raise exception 'Selected pickup slot is unavailable or full.' using errcode = 'P0001';
  end if;

  update public.pickup_slots
  set current_bookings = current_bookings + 1
  where id = p_pickup_slot_id;

  v_end_date := p_start_date + (v_plan.duration_days - 1);
  v_payment_status := case when p_payment_method = 'upi_simulated' then 'paid' else 'pending' end;

  insert into public.subscriptions (
    student_id, restaurant_id, plan_id, pickup_slot_id, plan_name,
    meals_per_week, meal_type, price, start_date, end_date, status,
    payment_method, payment_status, idempotency_key
  )
  values (
    p_student_id, v_plan.restaurant_id, v_plan.id, p_pickup_slot_id, v_plan.name,
    v_plan.meals_per_week, v_plan.meal_type, v_plan.price, p_start_date, v_end_date, 'active',
    p_payment_method, v_payment_status, nullif(trim(coalesce(p_idempotency_key, '')), '')
  )
  returning * into v_sub;

  perform public.generate_subscription_meals(
    v_sub.id, p_start_date, v_end_date, v_plan.meal_type, p_pickup_slot_id
  );

  insert into public.subscription_events (subscription_id, actor_id, event_type, details)
  values (
    v_sub.id, p_student_id, 'created',
    'Subscribed to ' || v_plan.name || ' (' || p_start_date || ' to ' || v_end_date || ')'
  );

  return jsonb_build_object(
    'subscription_id', v_sub.id,
    'status', v_sub.status,
    'price', v_sub.price,
    'start_date', v_sub.start_date,
    'end_date', v_sub.end_date
  );
end;
$$;

-- Student Subscriptions Full Read
create or replace function public.get_student_subscriptions_full(p_student_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', s.id,
        'student_id', s.student_id,
        'restaurant_id', s.restaurant_id,
        'restaurant_name', coalesce(r.name, 'Campus Kitchen'),
        'restaurant_image', r.image_url,
        'plan_id', s.plan_id,
        'plan_name', s.plan_name,
        'meal_type', s.meal_type,
        'meals_per_week', s.meals_per_week,
        'price', s.price,
        'start_date', s.start_date,
        'end_date', s.end_date,
        'status', s.status,
        'payment_method', s.payment_method,
        'payment_status', s.payment_status,
        'paused_at', s.paused_at,
        'pause_until', s.pause_until,
        'skip_cutoff_hours', s.skip_cutoff_hours,
        'pickup_slot_id', s.pickup_slot_id,
        'pickup_start_time', ps.start_time,
        'pickup_end_time', ps.end_time,
        'created_at', s.created_at,
        'meals', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'id', sm.id,
              'meal_date', sm.meal_date,
              'meal_slot', sm.meal_slot,
              'meal_status', sm.meal_status,
              'skipped_at', sm.skipped_at,
              'skip_reason', sm.skip_reason
            )
            order by sm.meal_date asc, sm.meal_slot asc
          )
          from public.subscription_meals sm
          where sm.subscription_id = s.id
        ), '[]'::jsonb),
        'events', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'id', se.id,
              'event_type', se.event_type,
              'details', se.details,
              'created_at', se.created_at
            )
            order by se.created_at desc
          )
          from public.subscription_events se
          where se.subscription_id = s.id
        ), '[]'::jsonb)
      )
      order by s.created_at desc
    ),
    '[]'::jsonb
  )
  from public.subscriptions s
  left join public.restaurants r on r.id = s.restaurant_id
  left join public.pickup_slots ps on ps.id = s.pickup_slot_id
  where s.student_id = p_student_id;
$$;

-- Skip Upcoming Meal (enforces cutoff policy)
create or replace function public.skip_subscription_meal(
  p_meal_id uuid,
  p_student_id uuid,
  p_reason text default 'Skipped by student'
)
returns public.subscription_meals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meal public.subscription_meals%rowtype;
  v_sub public.subscriptions%rowtype;
  v_slot public.pickup_slots%rowtype;
  v_cutoff_ts timestamptz;
  v_updated public.subscription_meals%rowtype;
begin
  select * into v_meal from public.subscription_meals where id = p_meal_id for update;
  if not found then
    raise exception 'Scheduled meal not found.' using errcode = 'P0002';
  end if;

  select * into v_sub from public.subscriptions
  where id = v_meal.subscription_id and student_id = p_student_id;
  if not found then
    raise exception 'Unauthorized access to subscription meal.' using errcode = '42501';
  end if;

  if v_sub.status <> 'active' then
    raise exception 'Meals can only be skipped on active subscriptions.' using errcode = '22023';
  end if;

  if v_meal.meal_status <> 'scheduled' then
    raise exception 'Only scheduled meals can be skipped.' using errcode = '22023';
  end if;

  select * into v_slot from public.pickup_slots where id = coalesce(v_meal.pickup_slot_id, v_sub.pickup_slot_id);
  v_cutoff_ts := (v_meal.meal_date + coalesce(v_slot.start_time, time '12:00:00'))
    - make_interval(hours => coalesce(v_sub.skip_cutoff_hours, 3));

  if now() >= v_cutoff_ts then
    raise exception 'Skip cutoff passed (% hours before pickup).', v_sub.skip_cutoff_hours
      using errcode = '22023';
  end if;

  update public.subscription_meals
  set
    meal_status = 'skipped',
    skipped_at = now(),
    skip_reason = coalesce(nullif(trim(p_reason), ''), 'Skipped by student')
  where id = p_meal_id
  returning * into v_updated;

  insert into public.subscription_events (subscription_id, actor_id, event_type, details)
  values (
    v_sub.id, p_student_id, 'meal_skipped',
    'Skipped ' || v_meal.meal_slot || ' on ' || v_meal.meal_date
  );

  return v_updated;
end;
$$;

-- Pause Subscription
create or replace function public.pause_student_subscription(
  p_subscription_id uuid,
  p_student_id uuid,
  p_pause_until date default null
)
returns public.subscriptions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub public.subscriptions%rowtype;
  v_updated public.subscriptions%rowtype;
begin
  select * into v_sub from public.subscriptions
  where id = p_subscription_id and student_id = p_student_id
  for update;

  if not found then
    raise exception 'Subscription not found.' using errcode = 'P0002';
  end if;

  if v_sub.status <> 'active' then
    raise exception 'Only active subscriptions can be paused.' using errcode = '22023';
  end if;

  update public.subscriptions
  set
    status = 'paused',
    paused_at = now(),
    pause_until = p_pause_until
  where id = p_subscription_id
  returning * into v_updated;

  -- Cancel future scheduled meals while paused (does not extend end_date or change price)
  update public.subscription_meals
  set meal_status = 'cancelled'
  where subscription_id = p_subscription_id
    and meal_status = 'scheduled'
    and meal_date > current_date
    and (p_pause_until is null or meal_date <= p_pause_until);

  insert into public.subscription_events (subscription_id, actor_id, event_type, details)
  values (
    p_subscription_id, p_student_id, 'paused',
    'Subscription paused' || coalesce(' until ' || p_pause_until::text, '')
  );

  return v_updated;
end;
$$;

-- Resume Subscription (regenerates remaining scheduled meals safely without duplicates)
create or replace function public.resume_student_subscription(
  p_subscription_id uuid,
  p_student_id uuid
)
returns public.subscriptions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub public.subscriptions%rowtype;
  v_updated public.subscriptions%rowtype;
  v_from date;
begin
  select * into v_sub from public.subscriptions
  where id = p_subscription_id and student_id = p_student_id
  for update;

  if not found then
    raise exception 'Subscription not found.' using errcode = 'P0002';
  end if;

  if v_sub.status <> 'paused' then
    raise exception 'Only paused subscriptions can be resumed.' using errcode = '22023';
  end if;

  if v_sub.end_date < current_date then
    update public.subscriptions set status = 'expired' where id = p_subscription_id;
    raise exception 'Subscription duration has already ended.' using errcode = '22023';
  end if;

  update public.subscriptions
  set
    status = 'active',
    paused_at = null,
    pause_until = null
  where id = p_subscription_id
  returning * into v_updated;

  -- Restore any cancelled future meals back to scheduled (skipping already-skipped ones)
  update public.subscription_meals
  set meal_status = 'scheduled'
  where subscription_id = p_subscription_id
    and meal_status = 'cancelled'
    and meal_date >= current_date
    and meal_date <= v_sub.end_date;

  v_from := greatest(current_date, v_sub.start_date);
  perform public.generate_subscription_meals(
    p_subscription_id, v_from, v_sub.end_date, v_sub.meal_type, v_sub.pickup_slot_id
  );

  insert into public.subscription_events (subscription_id, actor_id, event_type, details)
  values (p_subscription_id, p_student_id, 'resumed', 'Subscription resumed');

  return v_updated;
end;
$$;

-- Restaurant Owner Subscription Demand Summary (anonymized, no unnecessary student PII)
create or replace function public.get_restaurant_subscription_summary(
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
begin
  select exists(
    select 1 from public.restaurants
    where id = p_restaurant_id and owner_id = p_owner_id
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'Access denied to restaurant subscriptions.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'active_subscribers', (
      select count(*) from public.subscriptions
      where restaurant_id = p_restaurant_id and status = 'active'
    ),
    'paused_subscriptions', (
      select count(*) from public.subscriptions
      where restaurant_id = p_restaurant_id and status = 'paused'
    ),
    'today_lunch_meals', (
      select count(*) from public.subscription_meals sm
      join public.subscriptions s on s.id = sm.subscription_id
      where s.restaurant_id = p_restaurant_id
        and sm.meal_date = current_date
        and sm.meal_slot = 'lunch'
        and sm.meal_status = 'scheduled'
        and s.status = 'active'
    ),
    'today_dinner_meals', (
      select count(*) from public.subscription_meals sm
      join public.subscriptions s on s.id = sm.subscription_id
      where s.restaurant_id = p_restaurant_id
        and sm.meal_date = current_date
        and sm.meal_slot = 'dinner'
        and sm.meal_status = 'scheduled'
        and s.status = 'active'
    ),
    'upcoming_scheduled_meals', (
      select count(*) from public.subscription_meals sm
      join public.subscriptions s on s.id = sm.subscription_id
      where s.restaurant_id = p_restaurant_id
        and sm.meal_date >= current_date
        and sm.meal_status = 'scheduled'
        and s.status = 'active'
    ),
    'skipped_meals', (
      select count(*) from public.subscription_meals sm
      join public.subscriptions s on s.id = sm.subscription_id
      where s.restaurant_id = p_restaurant_id
        and sm.meal_status = 'skipped'
    ),
    'subscriptions', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', s.id,
          'plan_name', s.plan_name,
          'meal_type', s.meal_type,
          'start_date', s.start_date,
          'end_date', s.end_date,
          'status', s.status,
          'pickup_start_time', ps.start_time,
          'pickup_end_time', ps.end_time
        )
        order by s.created_at desc
      )
      from public.subscriptions s
      left join public.pickup_slots ps on ps.id = s.pickup_slot_id
      where s.restaurant_id = p_restaurant_id
    ), '[]'::jsonb),
    'schedule_by_date', coalesce((
      select jsonb_agg(row_to_json(t))
      from (
        select
          sm.meal_date,
          sm.meal_slot,
          count(*) filter (where sm.meal_status = 'scheduled' and s.status = 'active') as scheduled_count,
          count(*) filter (where sm.meal_status = 'skipped') as skipped_count
        from public.subscription_meals sm
        join public.subscriptions s on s.id = sm.subscription_id
        where s.restaurant_id = p_restaurant_id
          and sm.meal_date >= current_date
        group by sm.meal_date, sm.meal_slot
        order by sm.meal_date asc, sm.meal_slot asc
        limit 30
      ) t
    ), '[]'::jsonb)
  );
end;
$$;

-- Admin Subscription Overview
create or replace function public.get_admin_subscription_overview()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'total_subscriptions', (select count(*) from public.subscriptions),
    'active_subscriptions', (select count(*) from public.subscriptions where status = 'active'),
    'paused_subscriptions', (select count(*) from public.subscriptions where status = 'paused'),
    'expired_subscriptions', (select count(*) from public.subscriptions where status = 'expired'),
    'cancelled_subscriptions', (select count(*) from public.subscriptions where status = 'cancelled'),
    'recorded_payment_total', coalesce((
      select sum(price) from public.subscriptions where payment_status = 'paid'
    ), 0),
    'by_restaurant', coalesce((
      select jsonb_agg(row_to_json(t))
      from (
        select
          r.id as restaurant_id,
          r.name as restaurant_name,
          count(s.id) as total_count,
          count(s.id) filter (where s.status = 'active') as active_count,
          coalesce(sum(s.price) filter (where s.payment_status = 'paid'), 0) as paid_total
        from public.restaurants r
        left join public.subscriptions s on s.restaurant_id = r.id
        group by r.id, r.name
        having count(s.id) > 0
        order by total_count desc
      ) t
    ), '[]'::jsonb),
    'recent_events', coalesce((
      select jsonb_agg(row_to_json(e))
      from (
        select
          se.id,
          se.subscription_id,
          se.event_type,
          se.details,
          se.created_at,
          s.plan_name,
          r.name as restaurant_name
        from public.subscription_events se
        join public.subscriptions s on s.id = se.subscription_id
        left join public.restaurants r on r.id = s.restaurant_id
        order by se.created_at desc
        limit 20
      ) e
    ), '[]'::jsonb)
  );
$$;

grant execute on function public.get_available_subscription_plans() to anon, authenticated;
grant execute on function public.get_owner_subscription_plans(uuid, uuid) to anon, authenticated;
grant execute on function public.upsert_owner_subscription_plan(uuid, uuid, uuid, text, text, text, integer, numeric, text, boolean) to anon, authenticated;
grant execute on function public.create_student_subscription(uuid, uuid, uuid, date, text, text) to anon, authenticated;
grant execute on function public.get_student_subscriptions_full(uuid) to anon, authenticated;
grant execute on function public.skip_subscription_meal(uuid, uuid, text) to anon, authenticated;
grant execute on function public.pause_student_subscription(uuid, uuid, date) to anon, authenticated;
grant execute on function public.resume_student_subscription(uuid, uuid) to anon, authenticated;
grant execute on function public.get_restaurant_subscription_summary(uuid, uuid) to anon, authenticated;
grant execute on function public.get_admin_subscription_overview() to anon, authenticated;
