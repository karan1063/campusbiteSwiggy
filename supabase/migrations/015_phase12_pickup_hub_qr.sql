-- ============================================================================
-- CampusBite Phase 12: Smart Campus Pickup Hub, QR Verification & MCP Support
-- Safe, additive migration. Preserves Phases 1-11 data, RLS, and triggers.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Configurable Campus Pickup Hub (no hardcoded real campus address)
create table if not exists public.pickup_hub_config (
  id integer primary key default 1 check (id = 1),
  hub_name text not null default 'CampusBite Central Pickup Hub',
  location_description text not null default 'Configurable Campus Hub — Counter A & B',
  instructions text not null default 'Present your QR pickup pass or reference code to authorized pickup staff.',
  updated_by text,
  updated_at timestamptz not null default now()
);

insert into public.pickup_hub_config (id)
values (1)
on conflict (id) do nothing;

alter table public.pickup_hub_config enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'pickup_hub_config'
      and policyname = 'pickup_hub_config_select_all'
  ) then
    create policy pickup_hub_config_select_all
      on public.pickup_hub_config for select
      to anon, authenticated
      using (true);
  end if;
end $$;

grant select on public.pickup_hub_config to anon, authenticated;

-- 2. Cryptographic Pickup Passes (Individual, Group Participant, Subscription Meal)
create table if not exists public.pickup_passes (
  id uuid primary key default gen_random_uuid(),
  pass_type text not null check (pass_type in ('individual', 'group_participant', 'subscription_meal')),
  order_id uuid references public.orders(id) on delete cascade,
  group_order_id uuid references public.group_orders(id) on delete cascade,
  subscription_meal_id uuid references public.subscription_meals(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  pickup_slot_id uuid references public.pickup_slots(id) on delete restrict,
  pickup_date date not null,
  pickup_ref text not null unique,
  pass_token text not null unique,
  pass_status text not null default 'awaiting_preparation'
    check (pass_status in (
      'awaiting_preparation',
      'ready_for_pickup',
      'available_at_hub',
      'collected',
      'expired',
      'cancelled'
    )),
  handed_over_at timestamptz,
  available_at_hub_at timestamptz,
  collected_at timestamptz,
  collected_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_pickup_passes_unique_individual
  on public.pickup_passes(order_id)
  where pass_type = 'individual' and order_id is not null;

create unique index if not exists idx_pickup_passes_unique_group_participant
  on public.pickup_passes(group_order_id, student_id)
  where pass_type = 'group_participant' and group_order_id is not null;

create unique index if not exists idx_pickup_passes_unique_sub_meal
  on public.pickup_passes(subscription_meal_id)
  where pass_type = 'subscription_meal' and subscription_meal_id is not null;

create index if not exists idx_pickup_passes_student on public.pickup_passes(student_id, pickup_date desc);
create index if not exists idx_pickup_passes_status on public.pickup_passes(pass_status, pickup_date);
create index if not exists idx_pickup_passes_slot on public.pickup_passes(pickup_slot_id);

alter table public.pickup_passes enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'pickup_passes'
      and policyname = 'pickup_passes_select_own_or_admin'
  ) then
    create policy pickup_passes_select_own_or_admin
      on public.pickup_passes for select
      to authenticated
      using (student_id = auth.uid() or public.is_admin());
  end if;
end $$;

-- 3. Pickup Audit Events
create table if not exists public.pickup_audit_events (
  id uuid primary key default gen_random_uuid(),
  pickup_pass_id uuid references public.pickup_passes(id) on delete set null,
  event_type text not null,
  actor_id text not null,
  actor_role text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_pickup_audit_events_created
  on public.pickup_audit_events(created_at desc);

alter table public.pickup_audit_events enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'pickup_audit_events'
      and policyname = 'pickup_audit_admin_only'
  ) then
    create policy pickup_audit_admin_only
      on public.pickup_audit_events for all
      to authenticated
      using (public.is_admin())
      with check (public.is_admin());
  end if;
end $$;

-- Helper: cryptographically secure pickup token & short ref
create or replace function public.generate_pickup_ref()
returns text
language sql
volatile
set search_path = public, extensions
as $$
  select 'PKP-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6));
$$;

-- 4. Sync & Return Student Pickup Passes (Individual, Group Participant, Subscription Meal)
create or replace function public.get_or_issue_student_pickup_passes(
  p_student_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_rec record;
  v_status text;
  v_hub public.pickup_hub_config%rowtype;
begin
  if p_student_id is null then
    raise exception 'Authentication required.' using errcode = '28000';
  end if;

  -- A. Sync individual orders (excluding group consolidated orders)
  for v_rec in
    select o.id, o.restaurant_id, o.pickup_slot_id, o.order_status, ps.pickup_date
    from public.orders o
    join public.pickup_slots ps on ps.id = o.pickup_slot_id
    where o.student_id = p_student_id
      and not exists (
        select 1 from public.group_orders go where go.consolidated_order_id = o.id
      )
  loop
    v_status := case
      when v_rec.order_status = 'cancelled' then 'cancelled'
      when v_rec.order_status in ('collected', 'picked_up') then 'collected'
      when v_rec.order_status = 'ready_for_pickup' then 'ready_for_pickup'
      else 'awaiting_preparation'
    end;

    insert into public.pickup_passes (
      pass_type, order_id, student_id, restaurant_id, pickup_slot_id,
      pickup_date, pickup_ref, pass_token, pass_status
    )
    values (
      'individual', v_rec.id, p_student_id, v_rec.restaurant_id, v_rec.pickup_slot_id,
      v_rec.pickup_date, public.generate_pickup_ref(), encode(gen_random_bytes(24), 'hex'), v_status
    )
    on conflict (order_id) where pass_type = 'individual' and order_id is not null
    do update set
      pass_status = case
        when public.pickup_passes.pass_status = 'collected' then 'collected'
        when v_status = 'cancelled' then 'cancelled'
        when v_status = 'collected' then 'collected'
        when public.pickup_passes.pass_status = 'available_at_hub' and v_status = 'ready_for_pickup' then 'available_at_hub'
        else v_status
      end,
      updated_at = now();
  end loop;

  -- B. Sync participant-level passes for submitted group orders
  for v_rec in
    select
      go.id as group_order_id,
      go.consolidated_order_id,
      go.restaurant_id,
      go.pickup_slot_id,
      go.status as group_status,
      ps.pickup_date
    from public.group_members gm
    join public.group_orders go on go.id = gm.group_order_id
    join public.pickup_slots ps on ps.id = go.pickup_slot_id
    where gm.student_id = p_student_id
      and go.status in ('submitted', 'preparing', 'ready_for_pickup', 'completed', 'cancelled')
      and exists (
        select 1 from public.group_cart_items gci
        where gci.group_order_id = go.id and gci.student_id = p_student_id
      )
  loop
    v_status := case
      when v_rec.group_status = 'cancelled' then 'cancelled'
      when v_rec.group_status = 'completed' then 'collected'
      when v_rec.group_status = 'ready_for_pickup' then 'ready_for_pickup'
      else 'awaiting_preparation'
    end;

    insert into public.pickup_passes (
      pass_type, order_id, group_order_id, student_id, restaurant_id, pickup_slot_id,
      pickup_date, pickup_ref, pass_token, pass_status
    )
    values (
      'group_participant', v_rec.consolidated_order_id, v_rec.group_order_id,
      p_student_id, v_rec.restaurant_id, v_rec.pickup_slot_id,
      v_rec.pickup_date, public.generate_pickup_ref(), encode(gen_random_bytes(24), 'hex'), v_status
    )
    on conflict (group_order_id, student_id) where pass_type = 'group_participant' and group_order_id is not null
    do update set
      pass_status = case
        when public.pickup_passes.pass_status = 'collected' then 'collected'
        when v_status = 'cancelled' then 'cancelled'
        when v_status = 'collected' then 'collected'
        when public.pickup_passes.pass_status = 'available_at_hub' and v_status = 'ready_for_pickup' then 'available_at_hub'
        else v_status
      end,
      updated_at = now();
  end loop;

  -- C. Sync subscription meals (only active subscriptions & upcoming/recent meals)
  for v_rec in
    select
      sm.id as meal_id,
      sm.meal_date,
      sm.meal_status,
      s.restaurant_id,
      s.pickup_slot_id,
      s.status as sub_status
    from public.subscription_meals sm
    join public.subscriptions s on s.id = sm.subscription_id
    where s.student_id = p_student_id
      and s.restaurant_id is not null
      and sm.meal_date >= current_date - interval '1 day'
      and sm.meal_date <= current_date + interval '7 days'
  loop
    v_status := case
      when v_rec.sub_status in ('cancelled', 'paused') or v_rec.meal_status = 'skipped' then 'cancelled'
      when v_rec.meal_status in ('picked_up', 'delivered') then 'collected'
      when v_rec.meal_date = current_date and v_rec.sub_status = 'active' then 'ready_for_pickup'
      else 'awaiting_preparation'
    end;

    insert into public.pickup_passes (
      pass_type, subscription_meal_id, student_id, restaurant_id, pickup_slot_id,
      pickup_date, pickup_ref, pass_token, pass_status
    )
    values (
      'subscription_meal', v_rec.meal_id, p_student_id, v_rec.restaurant_id, v_rec.pickup_slot_id,
      v_rec.meal_date, public.generate_pickup_ref(), encode(gen_random_bytes(24), 'hex'), v_status
    )
    on conflict (subscription_meal_id) where pass_type = 'subscription_meal' and subscription_meal_id is not null
    do update set
      pass_status = case
        when public.pickup_passes.pass_status = 'collected' then 'collected'
        when v_status = 'cancelled' then 'cancelled'
        when v_status = 'collected' then 'collected'
        when public.pickup_passes.pass_status = 'available_at_hub' and v_status = 'ready_for_pickup' then 'available_at_hub'
        else v_status
      end,
      updated_at = now();
  end loop;

  select * into v_hub from public.pickup_hub_config where id = 1;

  return jsonb_build_object(
    'hub', jsonb_build_object(
      'hub_name', v_hub.hub_name,
      'location_description', v_hub.location_description,
      'instructions', v_hub.instructions
    ),
    'passes', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', pp.id,
          'pass_type', pp.pass_type,
          'order_id', pp.order_id,
          'group_order_id', pp.group_order_id,
          'subscription_meal_id', pp.subscription_meal_id,
          'pickup_ref', pp.pickup_ref,
          'qr_payload', 'CB-PKP:' || pp.pass_token,
          'pass_status', pp.pass_status,
          'pickup_date', pp.pickup_date,
          'start_time', ps.start_time,
          'end_time', ps.end_time,
          'restaurant_name', r.name,
          'handed_over_at', pp.handed_over_at,
          'available_at_hub_at', pp.available_at_hub_at,
          'collected_at', pp.collected_at,
          'items_summary', case
            when pp.pass_type = 'individual' then coalesce((
              select string_agg(oi.quantity || 'x ' || mi.name, ', ')
              from public.order_items oi
              join public.menu_items mi on mi.id = oi.menu_item_id
              where oi.order_id = pp.order_id
            ), 'Meal Order')
            when pp.pass_type = 'group_participant' then coalesce((
              select string_agg(gci.quantity || 'x ' || mi.name, ', ')
              from public.group_cart_items gci
              join public.menu_items mi on mi.id = gci.menu_item_id
              where gci.group_order_id = pp.group_order_id and gci.student_id = p_student_id
            ), 'Group Share')
            else coalesce((
              select s.plan_name || ' (' || s.meal_type || ')'
              from public.subscription_meals sm
              join public.subscriptions s on s.id = sm.subscription_id
              where sm.id = pp.subscription_meal_id
            ), 'Subscription Meal')
          end
        )
        order by pp.pickup_date asc, pp.created_at desc
      )
      from public.pickup_passes pp
      join public.restaurants r on r.id = pp.restaurant_id
      left join public.pickup_slots ps on ps.id = pp.pickup_slot_id
      where pp.student_id = p_student_id
    ), '[]'::jsonb)
  );
end;
$$;

-- 5. Restaurant Handover to Pickup Hub (does NOT mark collected)
create or replace function public.restaurant_handover_to_hub(
  p_owner_id uuid,
  p_order_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_is_owner boolean;
  v_count integer;
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found then
    raise exception 'Order not found.' using errcode = 'P0002';
  end if;

  select exists(
    select 1 from public.restaurants
    where id = v_order.restaurant_id and owner_id = p_owner_id
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'You do not own this restaurant.' using errcode = '42501';
  end if;

  if v_order.order_status <> 'ready_for_pickup' then
    raise exception 'Order must be Ready for Pickup before handover.' using errcode = '22023';
  end if;

  -- Ensure passes exist for the student(s)
  perform public.get_or_issue_student_pickup_passes(v_order.student_id);

  update public.pickup_passes
  set handed_over_at = coalesce(handed_over_at, now()),
      updated_at = now()
  where order_id = p_order_id
    and pass_status in ('ready_for_pickup', 'available_at_hub');

  get diagnostics v_count = row_count;

  insert into public.pickup_audit_events (event_type, actor_id, actor_role, details)
  values (
    'restaurant_handover',
    p_owner_id::text,
    'restaurant',
    jsonb_build_object('order_id', p_order_id, 'passes_updated', v_count)
  );

  return jsonb_build_object('order_id', p_order_id, 'handed_over', true, 'passes_updated', v_count);
end;
$$;

-- 6. Hub Staff Records Order Available at Pickup Hub + Student Notification
create or replace function public.hub_mark_order_available(
  p_staff_id text,
  p_staff_role text,
  p_pass_id uuid
)
returns public.pickup_passes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pass public.pickup_passes%rowtype;
  v_updated public.pickup_passes%rowtype;
begin
  if p_staff_role <> 'admin' then
    raise exception 'Only authorized pickup hub staff can mark orders available.' using errcode = '42501';
  end if;

  select * into v_pass from public.pickup_passes where id = p_pass_id for update;
  if not found then
    raise exception 'Pickup pass not found.' using errcode = 'P0002';
  end if;

  if v_pass.pass_status not in ('ready_for_pickup', 'available_at_hub') then
    raise exception 'Pass must be Ready for Pickup before marking Available at Hub (current: %).', v_pass.pass_status
      using errcode = '22023';
  end if;

  update public.pickup_passes
  set
    pass_status = 'available_at_hub',
    available_at_hub_at = coalesce(available_at_hub_at, now()),
    updated_at = now()
  where id = p_pass_id
  returning * into v_updated;

  insert into public.pickup_audit_events (pickup_pass_id, event_type, actor_id, actor_role, details)
  values (p_pass_id, 'available_at_hub', p_staff_id, p_staff_role, jsonb_build_object('pickup_ref', v_pass.pickup_ref));

  -- Deduplicated student notification
  if not exists (
    select 1 from public.notifications n
    where n.user_id = v_pass.student_id
      and n.message like '%' || v_pass.pickup_ref || '%available at the CampusBite Pickup Hub%'
  ) then
    insert into public.notifications (user_id, message)
    values (
      v_pass.student_id,
      'Pickup Pass ' || v_pass.pickup_ref || ' is now available at the CampusBite Pickup Hub! Present your QR pass to collect.'
    );
  end if;

  return v_updated;
end;
$$;

-- 7. Preview & Atomic Collection Verification (QR Token or Manual Ref)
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
begin
  if p_staff_role <> 'admin' then
    raise exception 'Unauthorized: pickup staff role required.' using errcode = '42501';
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

  select name into v_rest_name from public.restaurants where id = v_pass.restaurant_id;
  select coalesce(pickup_date::text || ' ' || left(start_time::text, 5) || '-' || left(end_time::text, 5), v_pass.pickup_date::text)
    into v_slot_text
  from public.pickup_slots where id = v_pass.pickup_slot_id;

  if v_pass.pass_status = 'collected' then
    v_eligibility := 'already_collected';
    v_reason := 'This pickup pass has already been collected.';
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
    v_reason := 'Eligible for collection.';
  end if;

  return jsonb_build_object(
    'found', true,
    'eligibility', v_eligibility,
    'reason', v_reason,
    'pass', jsonb_build_object(
      'id', v_pass.id,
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
begin
  if p_staff_role <> 'admin' then
    raise exception 'Unauthorized: only authorized pickup staff can verify collections.' using errcode = '42501';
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

  if v_pass.pass_status = 'collected' then
    raise exception 'Duplicate scan rejected: already collected at %.', v_pass.collected_at using errcode = '22023';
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

  -- Extra check for subscription meals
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

  -- Update individual order & pickup_verifications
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

  -- For group orders: only mark consolidated order completed when ALL participant passes are collected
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
    'Pickup Pass ' || v_pass.pickup_ref || ' has been collected from the CampusBite Pickup Hub.'
  );

  return jsonb_build_object(
    'collected', true,
    'pickup_ref', v_updated.pickup_ref,
    'collected_at', v_updated.collected_at,
    'pass_type', v_updated.pass_type
  );
end;
$$;

-- 8. Admin Hub & Slot Configuration + Pickup Hub Operations Dashboard
create or replace function public.admin_manage_pickup_hub(
  p_admin_id text,
  p_hub_name text,
  p_location text,
  p_instructions text
)
returns public.pickup_hub_config
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated public.pickup_hub_config%rowtype;
begin
  if length(trim(coalesce(p_hub_name, ''))) = 0 or length(trim(coalesce(p_location, ''))) = 0 then
    raise exception 'Hub name and location are required.' using errcode = '22023';
  end if;

  update public.pickup_hub_config
  set
    hub_name = trim(p_hub_name),
    location_description = trim(p_location),
    instructions = coalesce(nullif(trim(p_instructions), ''), instructions),
    updated_by = p_admin_id,
    updated_at = now()
  where id = 1
  returning * into v_updated;

  return v_updated;
end;
$$;

create or replace function public.admin_manage_pickup_slot(
  p_slot_id uuid,
  p_capacity integer,
  p_is_active boolean
)
returns public.pickup_slots
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slot public.pickup_slots%rowtype;
  v_updated public.pickup_slots%rowtype;
begin
  select * into v_slot from public.pickup_slots where id = p_slot_id for update;
  if not found then
    raise exception 'Pickup slot not found.' using errcode = 'P0002';
  end if;

  if p_capacity is null or p_capacity < v_slot.current_bookings then
    raise exception 'Capacity (%) cannot be less than current bookings (%).', p_capacity, v_slot.current_bookings
      using errcode = '22023';
  end if;

  update public.pickup_slots
  set capacity = p_capacity, is_active = p_is_active
  where id = p_slot_id
  returning * into v_updated;

  return v_updated;
end;
$$;

create or replace function public.get_pickup_hub_dashboard(
  p_date date default null,
  p_restaurant_id uuid default null,
  p_slot_id uuid default null,
  p_status text default null,
  p_pass_type text default null
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'hub', (select row_to_json(h) from public.pickup_hub_config h where h.id = 1),
    'kpis', jsonb_build_object(
      'expected_today', (select count(*) from public.pickup_passes where pickup_date = current_date and pass_status <> 'cancelled'),
      'ready_for_pickup', (select count(*) from public.pickup_passes where pass_status in ('ready_for_pickup', 'available_at_hub')),
      'pending_collections', (select count(*) from public.pickup_passes where pass_status in ('awaiting_preparation', 'ready_for_pickup', 'available_at_hub')),
      'completed_collections', (select count(*) from public.pickup_passes where pass_status = 'collected'),
      'expired_or_cancelled', (select count(*) from public.pickup_passes where pass_status in ('expired', 'cancelled'))
    ),
    'slots', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', ps.id,
          'pickup_date', ps.pickup_date,
          'start_time', ps.start_time,
          'end_time', ps.end_time,
          'capacity', ps.capacity,
          'current_bookings', ps.current_bookings,
          'is_active', ps.is_active,
          'pending_passes', (select count(*) from public.pickup_passes pp where pp.pickup_slot_id = ps.id and pp.pass_status in ('awaiting_preparation', 'ready_for_pickup', 'available_at_hub')),
          'collected_passes', (select count(*) from public.pickup_passes pp where pp.pickup_slot_id = ps.id and pp.pass_status = 'collected')
        )
        order by ps.pickup_date asc, ps.start_time asc
      )
      from public.pickup_slots ps
      limit 30
    ), '[]'::jsonb),
    'passes', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', pp.id,
          'pass_type', pp.pass_type,
          'pickup_ref', pp.pickup_ref,
          'pass_status', pp.pass_status,
          'pickup_date', pp.pickup_date,
          'start_time', ps.start_time,
          'end_time', ps.end_time,
          'restaurant_name', r.name,
          'student_name', p.full_name,
          'handed_over_at', pp.handed_over_at,
          'available_at_hub_at', pp.available_at_hub_at,
          'collected_at', pp.collected_at
        )
        order by pp.pickup_date asc, pp.created_at desc
      )
      from public.pickup_passes pp
      join public.restaurants r on r.id = pp.restaurant_id
      join public.profiles p on p.id = pp.student_id
      left join public.pickup_slots ps on ps.id = pp.pickup_slot_id
      where (p_date is null or pp.pickup_date = p_date)
        and (p_restaurant_id is null or pp.restaurant_id = p_restaurant_id)
        and (p_slot_id is null or pp.pickup_slot_id = p_slot_id)
        and (p_status is null or length(trim(p_status)) = 0 or pp.pass_status = p_status)
        and (p_pass_type is null or length(trim(p_pass_type)) = 0 or pp.pass_type = p_pass_type)
      limit 60
    ), '[]'::jsonb)
  );
$$;

grant execute on function public.get_or_issue_student_pickup_passes(uuid) to anon, authenticated;
grant execute on function public.restaurant_handover_to_hub(uuid, uuid) to anon, authenticated;
grant execute on function public.hub_mark_order_available(text, text, uuid) to anon, authenticated;
grant execute on function public.verify_pickup_pass_preview(text, text, text) to anon, authenticated;
grant execute on function public.collect_pickup_pass_atomic(text, text, text) to anon, authenticated;
grant execute on function public.admin_manage_pickup_hub(text, text, text, text) to anon, authenticated;
grant execute on function public.admin_manage_pickup_slot(uuid, integer, boolean) to anon, authenticated;
grant execute on function public.get_pickup_hub_dashboard(date, uuid, uuid, text, text) to anon, authenticated;

-- 9. Extend enforce_order_update_rules safely for Pickup Hub atomic collection RPC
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

  -- Allow authorized Pickup Hub RPC to mark order picked_up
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
