-- CampusBite Initial Database Schema (Phase 1B: Database Foundation)
-- Target: Supabase PostgreSQL

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- 1.1 profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null default 'student'
    check (role in ('student', 'restaurant', 'admin')),
  created_at timestamptz not null default now()
);

-- 1.2 restaurants
create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  name text not null,
  description text not null default '',
  address text not null default '',
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 1.3 menu_items
create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  description text not null default '',
  price numeric(10, 2) not null check (price > 0),
  category text not null default 'Main',
  image_url text,
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);

-- 1.4 pickup_slots
create table if not exists public.pickup_slots (
  id uuid primary key default gen_random_uuid(),
  pickup_date date not null,
  start_time time not null,
  end_time time not null,
  capacity integer not null check (capacity > 0),
  current_bookings integer not null default 0
    check (current_bookings >= 0 and current_bookings <= capacity),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint pickup_slots_time_order_chk check (end_time > start_time),
  constraint pickup_slots_unique_window unique (pickup_date, start_time, end_time)
);

-- 1.5 group_orders (defined before orders if referenced, or standalone)
create table if not exists public.group_orders (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(id) on delete restrict,
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  pickup_slot_id uuid not null references public.pickup_slots(id) on delete restrict,
  status text not null default 'open'
    check (status in ('open', 'locked', 'submitted', 'cancelled')),
  created_at timestamptz not null default now()
);

-- 1.6 orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete restrict,
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  pickup_slot_id uuid not null references public.pickup_slots(id) on delete restrict,
  total_amount numeric(10, 2) not null check (total_amount >= 0),
  order_status text not null default 'pending'
    check (order_status in (
      'pending',
      'confirmed',
      'preparing',
      'ready_for_pickup',
      'picked_up',
      'cancelled'
    )),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  pickup_code text not null unique,
  created_at timestamptz not null default now()
);

-- 1.7 order_items (preserves historical unit_price and subtotal)
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10, 2) not null check (unit_price > 0),
  subtotal numeric(10, 2) not null check (subtotal >= 0),
  created_at timestamptz not null default now(),
  constraint order_items_subtotal_chk check (subtotal = round(unit_price * quantity, 2))
);

-- 1.8 subscriptions
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  plan_name text not null,
  meals_per_week integer not null check (meals_per_week > 0 and meals_per_week <= 21),
  price numeric(10, 2) not null check (price > 0),
  start_date date not null,
  end_date date not null,
  status text not null default 'active'
    check (status in ('active', 'paused', 'cancelled', 'expired')),
  created_at timestamptz not null default now(),
  constraint subscriptions_dates_chk check (end_date >= start_date)
);

-- 1.9 subscription_meals
create table if not exists public.subscription_meals (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  meal_date date not null,
  meal_status text not null default 'scheduled'
    check (meal_status in ('scheduled', 'delivered', 'picked_up', 'skipped', 'cancelled')),
  created_at timestamptz not null default now(),
  constraint subscription_meals_unique_day unique (subscription_id, meal_date)
);

-- 1.10 pickup_verifications (unique order_id prevents duplicate verification)
create table if not exists public.pickup_verifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete restrict,
  verified_by uuid not null references public.profiles(id) on delete restrict,
  verified_at timestamptz not null default now()
);

-- 1.11 notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 2. INDEXES
-- ============================================================================

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_restaurants_owner_id on public.restaurants(owner_id);
create index if not exists idx_restaurants_is_active on public.restaurants(is_active);
create index if not exists idx_menu_items_restaurant_id on public.menu_items(restaurant_id);
create index if not exists idx_menu_items_available on public.menu_items(restaurant_id, is_available);
create index if not exists idx_pickup_slots_date_active on public.pickup_slots(pickup_date, is_active);
create index if not exists idx_orders_student_id on public.orders(student_id);
create index if not exists idx_orders_restaurant_id on public.orders(restaurant_id);
create index if not exists idx_orders_pickup_slot_id on public.orders(pickup_slot_id);
create index if not exists idx_orders_status on public.orders(order_status);
create index if not exists idx_orders_created_at on public.orders(created_at desc);
create index if not exists idx_order_items_order_id on public.order_items(order_id);
create index if not exists idx_order_items_menu_item_id on public.order_items(menu_item_id);
create index if not exists idx_subscriptions_student_id on public.subscriptions(student_id);
create index if not exists idx_subscriptions_status on public.subscriptions(status);
create index if not exists idx_subscription_meals_sub_date on public.subscription_meals(subscription_id, meal_date);
create index if not exists idx_group_orders_created_by on public.group_orders(created_by);
create index if not exists idx_group_orders_slot on public.group_orders(pickup_slot_id, status);
create index if not exists idx_notifications_user_unread on public.notifications(user_id, is_read, created_at desc);

-- ============================================================================
-- 3. HELPER FUNCTIONS & SECURITY TRIGGERS
-- ============================================================================

create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.get_my_role() = 'admin', false);
$$;

-- Prevent non-admin users from changing their own role
create or replace function public.prevent_self_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if current_setting('role', true) <> 'service_role' and not public.is_admin() then
      raise exception 'Only administrators may change user roles.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_prevent_role_change on public.profiles;
create trigger trg_profiles_prevent_role_change
  before update on public.profiles
  for each row
  execute function public.prevent_self_role_change();

-- Enforce authorized order status transitions and immutable financial fields
create or replace function public.enforce_order_update_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_is_owner boolean;
begin
  if current_setting('role', true) = 'service_role' then
    return new;
  end if;

  v_role := public.get_my_role();

  if v_role = 'admin' then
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

drop trigger if exists trg_orders_enforce_updates on public.orders;
create trigger trg_orders_enforce_updates
  before update on public.orders
  for each row
  execute function public.enforce_order_update_rules();

-- ============================================================================
-- 4. TRANSACTIONAL RPC FUNCTIONS
-- ============================================================================

-- Atomic order creation: locks pickup slot, validates menu items & prices on server,
-- computes subtotal/total_amount, and inserts order + order_items in one transaction.
create or replace function public.create_order_with_items(
  p_restaurant_id uuid,
  p_pickup_slot_id uuid,
  p_items jsonb
)
returns table (order_id uuid, pickup_code text, total_amount numeric)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student_id uuid := auth.uid();
  v_slot public.pickup_slots%rowtype;
  v_item jsonb;
  v_menu_item_id uuid;
  v_qty integer;
  v_price numeric(10, 2);
  v_subtotal numeric(10, 2);
  v_total numeric(10, 2) := 0;
  v_order_id uuid;
  v_pickup_code text;
begin
  if v_student_id is null then
    raise exception 'Authentication required.' using errcode = '28000';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must contain at least one item.' using errcode = '22023';
  end if;

  -- Lock pickup slot to prevent overbooking under concurrent requests
  select * into v_slot
  from public.pickup_slots
  where id = p_pickup_slot_id
  for update;

  if not found then
    raise exception 'Pickup slot not found.' using errcode = 'P0002';
  end if;

  if not v_slot.is_active then
    raise exception 'Pickup slot is not active.' using errcode = '22023';
  end if;

  if v_slot.current_bookings >= v_slot.capacity then
    raise exception 'Pickup slot capacity reached.' using errcode = 'P0001';
  end if;

  update public.pickup_slots
  set current_bookings = current_bookings + 1
  where id = p_pickup_slot_id;

  v_pickup_code := 'CB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.orders (
    student_id,
    restaurant_id,
    pickup_slot_id,
    total_amount,
    order_status,
    payment_status,
    pickup_code
  )
  values (
    v_student_id,
    p_restaurant_id,
    p_pickup_slot_id,
    0,
    'pending',
    'pending',
    v_pickup_code
  )
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
    v_qty := (v_item ->> 'quantity')::integer;

    if v_qty is null or v_qty <= 0 then
      raise exception 'Item quantity must be greater than zero.' using errcode = '22023';
    end if;

    select mi.price into v_price
    from public.menu_items mi
    where mi.id = v_menu_item_id
      and mi.restaurant_id = p_restaurant_id
      and mi.is_available = true;

    if not found then
      raise exception 'Menu item % is unavailable or belongs to another restaurant.', v_menu_item_id
        using errcode = '22023';
    end if;

    v_subtotal := round(v_price * v_qty, 2);
    v_total := round(v_total + v_subtotal, 2);

    insert into public.order_items (
      order_id,
      menu_item_id,
      quantity,
      unit_price,
      subtotal
    )
    values (
      v_order_id,
      v_menu_item_id,
      v_qty,
      v_price,
      v_subtotal
    );
  end loop;

  update public.orders
  set total_amount = v_total
  where id = v_order_id;

  return query select v_order_id, v_pickup_code, v_total;
end;
$$;

-- Atomic pickup verification: prevents duplicate verification & marks order picked_up
create or replace function public.verify_order_pickup(p_order_id uuid)
returns public.pickup_verifications
language plpgsql
security definer
set search_path = public
as $$
declare
  v_verifier uuid := auth.uid();
  v_order public.orders%rowtype;
  v_verification public.pickup_verifications%rowtype;
begin
  if v_verifier is null or not public.is_admin() then
    raise exception 'Only administrators may verify pickups.' using errcode = '42501';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Order not found.' using errcode = 'P0002';
  end if;

  if v_order.order_status = 'picked_up' then
    raise exception 'Order has already been picked up.' using errcode = '23505';
  end if;

  if v_order.order_status <> 'ready_for_pickup' then
    raise exception 'Order is not ready for pickup (current status: %).', v_order.order_status
      using errcode = '22023';
  end if;

  insert into public.pickup_verifications (order_id, verified_by)
  values (p_order_id, v_verifier)
  returning * into v_verification;

  update public.orders
  set order_status = 'picked_up'
  where id = p_order_id;

  return v_verification;
end;
$$;

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.restaurants enable row level security;
alter table public.menu_items enable row level security;
alter table public.pickup_slots enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.subscriptions enable row level security;
alter table public.subscription_meals enable row level security;
alter table public.group_orders enable row level security;
alter table public.pickup_verifications enable row level security;
alter table public.notifications enable row level security;

-- profiles
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id and role = 'student');

create policy "profiles_update_own_or_admin"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- restaurants
create policy "restaurants_select_active_or_owner_or_admin"
  on public.restaurants for select
  using (is_active = true or owner_id = auth.uid() or public.is_admin());

create policy "restaurants_insert_admin_only"
  on public.restaurants for insert
  with check (public.is_admin());

create policy "restaurants_update_owner_or_admin"
  on public.restaurants for update
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

-- menu_items
create policy "menu_items_select_public_or_owner_or_admin"
  on public.menu_items for select
  using (
    is_available = true
    or exists (
      select 1 from public.restaurants r
      where r.id = menu_items.restaurant_id
        and (r.owner_id = auth.uid() or public.is_admin())
    )
  );

create policy "menu_items_manage_owner_or_admin"
  on public.menu_items for all
  using (
    public.is_admin()
    or exists (
      select 1 from public.restaurants r
      where r.id = menu_items.restaurant_id and r.owner_id = auth.uid()
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.restaurants r
      where r.id = menu_items.restaurant_id and r.owner_id = auth.uid()
    )
  );

-- pickup_slots
create policy "pickup_slots_select_active_or_admin"
  on public.pickup_slots for select
  using (is_active = true or public.is_admin());

create policy "pickup_slots_manage_admin_only"
  on public.pickup_slots for all
  using (public.is_admin())
  with check (public.is_admin());

-- orders
create policy "orders_select_student_restaurant_or_admin"
  on public.orders for select
  using (
    student_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.restaurants r
      where r.id = orders.restaurant_id and r.owner_id = auth.uid()
    )
  );

create policy "orders_insert_student_own"
  on public.orders for insert
  with check (student_id = auth.uid() or public.is_admin());

create policy "orders_update_student_restaurant_or_admin"
  on public.orders for update
  using (
    student_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.restaurants r
      where r.id = orders.restaurant_id and r.owner_id = auth.uid()
    )
  )
  with check (
    student_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.restaurants r
      where r.id = orders.restaurant_id and r.owner_id = auth.uid()
    )
  );

-- order_items
create policy "order_items_select_related_or_admin"
  on public.order_items for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.orders o
      left join public.restaurants r on r.id = o.restaurant_id
      where o.id = order_items.order_id
        and (o.student_id = auth.uid() or r.owner_id = auth.uid())
    )
  );

create policy "order_items_insert_own_order_or_admin"
  on public.order_items for insert
  with check (
    public.is_admin()
    or exists (
      select 1 from public.orders o
      where o.id = order_items.order_id and o.student_id = auth.uid()
    )
  );

-- subscriptions
create policy "subscriptions_select_own_or_admin"
  on public.subscriptions for select
  using (student_id = auth.uid() or public.is_admin());

create policy "subscriptions_insert_own_or_admin"
  on public.subscriptions for insert
  with check (student_id = auth.uid() or public.is_admin());

create policy "subscriptions_update_own_or_admin"
  on public.subscriptions for update
  using (student_id = auth.uid() or public.is_admin())
  with check (student_id = auth.uid() or public.is_admin());

-- subscription_meals
create policy "subscription_meals_select_own_or_admin"
  on public.subscription_meals for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.subscriptions s
      where s.id = subscription_meals.subscription_id and s.student_id = auth.uid()
    )
  );

create policy "subscription_meals_update_own_or_admin"
  on public.subscription_meals for update
  using (
    public.is_admin()
    or exists (
      select 1 from public.subscriptions s
      where s.id = subscription_meals.subscription_id and s.student_id = auth.uid()
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.subscriptions s
      where s.id = subscription_meals.subscription_id and s.student_id = auth.uid()
    )
  );

-- group_orders
create policy "group_orders_select_authenticated"
  on public.group_orders for select
  using (auth.uid() is not null);

create policy "group_orders_insert_own"
  on public.group_orders for insert
  with check (created_by = auth.uid() or public.is_admin());

create policy "group_orders_update_creator_or_admin"
  on public.group_orders for update
  using (created_by = auth.uid() or public.is_admin())
  with check (created_by = auth.uid() or public.is_admin());

-- pickup_verifications
create policy "pickup_verifications_select_admin_or_student"
  on public.pickup_verifications for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.orders o
      where o.id = pickup_verifications.order_id and o.student_id = auth.uid()
    )
  );

create policy "pickup_verifications_insert_admin_only"
  on public.pickup_verifications for insert
  with check (public.is_admin());

-- notifications
create policy "notifications_select_own_or_admin"
  on public.notifications for select
  using (user_id = auth.uid() or public.is_admin());

create policy "notifications_update_own_or_admin"
  on public.notifications for update
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());
