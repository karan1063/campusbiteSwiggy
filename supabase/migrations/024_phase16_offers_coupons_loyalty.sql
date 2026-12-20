-- CampusBite Migration 024: Phase 16 Smart Offers, Coupons, Loyalty & Referral System
-- Safe, additive, non-destructive migration.

-- 1. Coupons & Campaigns table
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text not null default '',
  discount_type text not null
    check (discount_type in ('percentage', 'flat', 'free_delivery')),
  discount_value numeric(10, 2) not null default 0
    check (discount_value >= 0),
  max_discount_cap numeric(10, 2)
    check (max_discount_cap is null or max_discount_cap > 0),
  min_order_amount numeric(10, 2) not null default 0
    check (min_order_amount >= 0),
  campaign_scope text not null default 'platform'
    check (campaign_scope in ('platform', 'restaurant', 'first_order', 'subscription', 'group_order')),
  funding_source text not null default 'platform'
    check (funding_source in ('platform', 'restaurant', 'shared')),
  restaurant_id uuid references public.restaurants(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  applicable_categories text[] not null default '{}',
  eligible_user_groups text[] not null default '{}',
  total_redemption_limit integer
    check (total_redemption_limit is null or total_redemption_limit > 0),
  per_student_limit integer not null default 1
    check (per_student_limit > 0),
  current_redemptions integer not null default 0
    check (current_redemptions >= 0),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_coupons_active_scope
  on public.coupons(is_active, campaign_scope, starts_at, expires_at);

create index if not exists idx_coupons_restaurant
  on public.coupons(restaurant_id, is_active);

-- 2. Financial Attribution & Coupon Redemptions ledger
create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid references public.coupons(id) on delete restrict,
  student_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  group_order_id uuid references public.group_orders(id) on delete set null,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  restaurant_id uuid references public.restaurants(id) on delete set null,
  discount_source text not null
    check (discount_source in ('coupon', 'loyalty_points', 'group_discount', 'subscription_benefit')),
  funding_responsibility text not null
    check (funding_responsibility in ('platform', 'restaurant', 'shared')),
  original_amount numeric(10, 2) not null check (original_amount >= 0),
  discount_amount numeric(10, 2) not null check (discount_amount >= 0),
  final_amount numeric(10, 2) not null check (final_amount >= 0),
  restaurant_contribution numeric(10, 2) not null default 0 check (restaurant_contribution >= 0),
  platform_contribution numeric(10, 2) not null default 0 check (platform_contribution >= 0),
  status text not null default 'applied'
    check (status in ('applied', 'reversed', 'refunded')),
  created_at timestamptz not null default now(),
  reversed_at timestamptz
);

create unique index if not exists idx_coupon_redemptions_order_coupon
  on public.coupon_redemptions(order_id, coupon_id)
  where order_id is not null and coupon_id is not null;

create index if not exists idx_coupon_redemptions_student_coupon
  on public.coupon_redemptions(student_id, coupon_id, status);

-- 3. Loyalty Rules, Accounts & Transaction Ledger
create table if not exists public.loyalty_rules (
  id integer primary key default 1 check (id = 1),
  points_per_100_inr integer not null default 5 check (points_per_100_inr >= 0),
  point_value_inr numeric(6, 2) not null default 1.00 check (point_value_inr > 0),
  max_redeem_percent integer not null default 25 check (max_redeem_percent > 0 and max_redeem_percent <= 100),
  min_order_for_earn numeric(10, 2) not null default 50 check (min_order_for_earn >= 0),
  referral_referrer_points integer not null default 50 check (referral_referrer_points >= 0),
  referral_referee_points integer not null default 30 check (referral_referee_points >= 0),
  points_expiry_days integer not null default 180 check (points_expiry_days > 0),
  updated_at timestamptz not null default now()
);

insert into public.loyalty_rules (id) values (1) on conflict (id) do nothing;

create table if not exists public.loyalty_accounts (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  available_points integer not null default 0 check (available_points >= 0),
  lifetime_earned integer not null default 0 check (lifetime_earned >= 0),
  lifetime_redeemed integer not null default 0 check (lifetime_redeemed >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  tx_type text not null
    check (tx_type in ('earn', 'redeem', 'reverse_earn', 'refund_redeem', 'referral_bonus', 'expire')),
  points integer not null,
  description text not null,
  idempotency_key text unique,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_loyalty_tx_student_created
  on public.loyalty_transactions(student_id, created_at desc);

-- 4. Referral Codes & Referrals
create table if not exists public.student_referral_codes (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  referral_code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referee_id uuid not null unique references public.profiles(id) on delete cascade,
  referral_code text not null,
  status text not null default 'pending'
    check (status in ('pending', 'qualified', 'rewarded', 'rejected')),
  qualifying_order_id uuid references public.orders(id) on delete set null,
  referrer_points integer not null default 0,
  referee_points integer not null default 0,
  created_at timestamptz not null default now(),
  rewarded_at timestamptz,
  check (referrer_id <> referee_id)
);

create index if not exists idx_referrals_referrer
  on public.referrals(referrer_id, status);

-- 5. Extend orders with financial attribution fields (non-destructive)
alter table public.orders
  add column if not exists original_amount numeric(10, 2),
  add column if not exists discount_amount numeric(10, 2) not null default 0,
  add column if not exists delivery_fee numeric(10, 2) not null default 0,
  add column if not exists applied_coupon_code text,
  add column if not exists loyalty_points_redeemed integer not null default 0,
  add column if not exists loyalty_discount_amount numeric(10, 2) not null default 0,
  add column if not exists platform_discount_share numeric(10, 2) not null default 0,
  add column if not exists restaurant_discount_share numeric(10, 2) not null default 0;

-- 6. RLS on Phase 16 tables
alter table public.coupons enable row level security;
alter table public.coupon_redemptions enable row level security;
alter table public.loyalty_rules enable row level security;
alter table public.loyalty_accounts enable row level security;
alter table public.loyalty_transactions enable row level security;
alter table public.student_referral_codes enable row level security;
alter table public.referrals enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='coupons' and policyname='coupons_public_read') then
    create policy "coupons_public_read" on public.coupons for select using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='loyalty_rules' and policyname='loyalty_rules_public_read') then
    create policy "loyalty_rules_public_read" on public.loyalty_rules for select using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='loyalty_accounts' and policyname='loyalty_accounts_own') then
    create policy "loyalty_accounts_own" on public.loyalty_accounts for select using (auth.uid() = student_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='loyalty_transactions' and policyname='loyalty_tx_own') then
    create policy "loyalty_tx_own" on public.loyalty_transactions for select using (auth.uid() = student_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='coupon_redemptions' and policyname='coupon_redemptions_own') then
    create policy "coupon_redemptions_own" on public.coupon_redemptions for select using (auth.uid() = student_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='student_referral_codes' and policyname='referral_codes_own') then
    create policy "referral_codes_own" on public.student_referral_codes for select using (auth.uid() = student_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='referrals' and policyname='referrals_own') then
    create policy "referrals_own" on public.referrals for select using (auth.uid() = referrer_id or auth.uid() = referee_id);
  end if;
end $$;

-- 7. Seed Demo Coupons (idempotent)
insert into public.coupons (
  code, title, description, discount_type, discount_value, max_discount_cap,
  min_order_amount, campaign_scope, funding_source, restaurant_id,
  total_redemption_limit, per_student_limit, starts_at, expires_at, is_active
)
values
  (
    'CAMPUS20',
    '20% Off CampusBite Meals',
    'Platform-funded 20% off up to ₹60 on orders of ₹149 or more.',
    'percentage', 20, 60, 149, 'platform', 'platform', null,
    500, 3, now() - interval '1 day', now() + interval '90 days', true
  ),
  (
    'FIRSTBITE',
    '₹50 Off First Order',
    'Welcome offer for new students: flat ₹50 off on first order ₹120+.',
    'flat', 50, null, 120, 'first_order', 'platform', null,
    500, 1, now() - interval '1 day', now() + interval '90 days', true
  ),
  (
    'FREEDEL',
    'Free Campus Delivery',
    'Waives the ₹20 campus delivery fee on delivery orders of ₹99+.',
    'free_delivery', 20, 20, 99, 'platform', 'platform', null,
    500, 5, now() - interval '1 day', now() + interval '90 days', true
  ),
  (
    'SPICE15',
    'Spice Route 15% Special',
    'Restaurant-funded 15% off up to ₹50 at Spice Route Dabba Kitchen.',
    'percentage', 15, 50, 150, 'restaurant', 'restaurant',
    (select id from public.restaurants where name ilike '%Spice Route%' limit 1),
    200, 2, now() - interval '1 day', now() + interval '60 days', true
  ),
  (
    'DABBA100',
    '₹100 Off Monthly Dabba',
    'Exclusive discount for monthly meal subscription plans ₹500+.',
    'flat', 100, null, 500, 'subscription', 'platform', null,
    200, 1, now() - interval '1 day', now() + interval '90 days', true
  ),
  (
    'SQUAD10',
    '10% Off Group Orders',
    'Extra 10% off up to ₹80 on consolidated hostel/club group orders ₹300+.',
    'percentage', 10, 80, 300, 'group_order', 'platform', null,
    200, 2, now() - interval '1 day', now() + interval '90 days', true
  )
on conflict (code) do nothing;

-- 8. Server-Side Coupon & Loyalty Pricing Preview RPC
create or replace function public.preview_checkout_offers(
  p_student_id uuid,
  p_restaurant_id uuid,
  p_items jsonb,
  p_coupon_code text default null,
  p_redeem_points integer default 0,
  p_fulfilment_type text default 'pickup'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_menu_item_id uuid;
  v_qty integer;
  v_price numeric(10, 2);
  v_category text;
  v_categories text[] := '{}';
  v_subtotal numeric(10, 2) := 0;
  v_delivery_fee numeric(10, 2) := case when p_fulfilment_type = 'delivery' then 20.00 else 0.00 end;
  v_coupon public.coupons%rowtype;
  v_code text := upper(trim(coalesce(p_coupon_code, '')));
  v_coupon_discount numeric(10, 2) := 0;
  v_coupon_valid boolean := false;
  v_coupon_message text := null;
  v_student_redemptions integer := 0;
  v_prior_orders integer := 0;
  v_loyalty_account public.loyalty_accounts%rowtype;
  v_rules public.loyalty_rules%rowtype;
  v_available_points integer := 0;
  v_max_redeemable_points integer := 0;
  v_applied_points integer := 0;
  v_loyalty_discount numeric(10, 2) := 0;
  v_after_coupon numeric(10, 2);
  v_final_total numeric(10, 2);
  v_platform_share numeric(10, 2) := 0;
  v_restaurant_share numeric(10, 2) := 0;
begin
  if p_student_id is null then
    raise exception 'Student ID is required';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart items are required';
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
    v_qty := greatest(1, coalesce((v_item ->> 'quantity')::integer, 1));
    select mi.price, mi.category into v_price, v_category
    from public.menu_items mi
    where mi.id = v_menu_item_id
      and mi.restaurant_id = p_restaurant_id
      and mi.is_available = true
      and coalesce(mi.is_archived, false) = false;

    if not found then
      raise exception 'One or more cart items are unavailable';
    end if;

    v_subtotal := v_subtotal + round(v_price * v_qty, 2);
    v_categories := array_append(v_categories, lower(v_category));
  end loop;

  -- Coupon validation
  if length(v_code) > 0 then
    select * into v_coupon
    from public.coupons
    where upper(code) = v_code;

    if not found then
      v_coupon_message := 'Coupon code "' || v_code || '" does not exist.';
    elsif not v_coupon.is_active then
      v_coupon_message := 'Coupon "' || v_code || '" is currently inactive.';
    elsif v_coupon.starts_at > now() then
      v_coupon_message := 'Coupon "' || v_code || '" is not active yet.';
    elsif v_coupon.expires_at is not null and v_coupon.expires_at < now() then
      v_coupon_message := 'Coupon "' || v_code || '" has expired.';
    elsif v_coupon.total_redemption_limit is not null and v_coupon.current_redemptions >= v_coupon.total_redemption_limit then
      v_coupon_message := 'Coupon "' || v_code || '" has reached its total redemption limit.';
    elsif v_coupon.campaign_scope in ('subscription', 'group_order') then
      v_coupon_message := 'Coupon "' || v_code || '" is only valid for ' || replace(v_coupon.campaign_scope, '_', ' ') || ' checkout.';
    elsif v_coupon.restaurant_id is not null and v_coupon.restaurant_id <> p_restaurant_id then
      v_coupon_message := 'Coupon "' || v_code || '" is valid only for its participating restaurant.';
    elsif v_subtotal < v_coupon.min_order_amount then
      v_coupon_message := 'Minimum order of ₹' || round(v_coupon.min_order_amount, 0)::text || ' required for "' || v_code || '".';
    elsif cardinality(v_coupon.applicable_categories) > 0 and not exists (
      select 1 from unnest(v_coupon.applicable_categories) ac
      where lower(ac) = any(v_categories)
    ) then
      v_coupon_message := 'Coupon "' || v_code || '" does not apply to items in your cart.';
    else
      select count(*) into v_student_redemptions
      from public.coupon_redemptions
      where coupon_id = v_coupon.id
        and student_id = p_student_id
        and status = 'applied';

      if v_student_redemptions >= v_coupon.per_student_limit then
        v_coupon_message := 'You have already reached the per-student limit for "' || v_code || '".';
      elsif v_coupon.campaign_scope = 'first_order' then
        select count(*) into v_prior_orders
        from public.orders
        where student_id = p_student_id
          and order_status <> 'cancelled';
        if v_prior_orders > 0 then
          v_coupon_message := 'Coupon "' || v_code || '" is valid only on your first order.';
        else
          v_coupon_valid := true;
        end if;
      else
        v_coupon_valid := true;
      end if;
    end if;

    if v_coupon_valid then
      if v_coupon.discount_type = 'percentage' then
        v_coupon_discount := round(v_subtotal * (v_coupon.discount_value / 100.0), 2);
        if v_coupon.max_discount_cap is not null then
          v_coupon_discount := least(v_coupon_discount, v_coupon.max_discount_cap);
        end if;
        v_coupon_discount := least(v_coupon_discount, v_subtotal);
      elsif v_coupon.discount_type = 'flat' then
        v_coupon_discount := least(v_coupon.discount_value, v_subtotal);
      elsif v_coupon.discount_type = 'free_delivery' then
        if p_fulfilment_type <> 'delivery' then
          v_coupon_valid := false;
          v_coupon_discount := 0;
          v_coupon_message := 'Free delivery coupon applies only when Campus Delivery is selected.';
        else
          v_coupon_discount := v_delivery_fee;
        end if;
      end if;

      if v_coupon_valid then
        v_coupon_message := 'Coupon "' || v_code || '" applied (-₹' || round(v_coupon_discount, 2)::text || ').';
        if v_coupon.funding_source = 'restaurant' then
          v_restaurant_share := v_coupon_discount;
        elsif v_coupon.funding_source = 'shared' then
          v_restaurant_share := round(v_coupon_discount / 2.0, 2);
          v_platform_share := round(v_coupon_discount - v_restaurant_share, 2);
        else
          v_platform_share := v_coupon_discount;
        end if;
      end if;
    end if;
  end if;

  -- Loyalty calculation
  select * into v_rules from public.loyalty_rules where id = 1;
  select * into v_loyalty_account from public.loyalty_accounts where student_id = p_student_id;
  v_available_points := coalesce(v_loyalty_account.available_points, 0);

  v_after_coupon := greatest(0, round((v_subtotal + v_delivery_fee) - v_coupon_discount, 2));
  v_max_redeemable_points := least(
    v_available_points,
    floor((v_after_coupon * (coalesce(v_rules.max_redeem_percent, 25) / 100.0)) / coalesce(v_rules.point_value_inr, 1.00))::integer
  );

  v_applied_points := greatest(0, least(coalesce(p_redeem_points, 0), v_max_redeemable_points));
  v_loyalty_discount := round(v_applied_points * coalesce(v_rules.point_value_inr, 1.00), 2);
  v_platform_share := v_platform_share + v_loyalty_discount;

  v_final_total := greatest(0, round(v_after_coupon - v_loyalty_discount, 2));

  return jsonb_build_object(
    'original_subtotal', v_subtotal,
    'delivery_fee', v_delivery_fee,
    'original_total', round(v_subtotal + v_delivery_fee, 2),
    'coupon_code', case when v_coupon_valid then v_code else null end,
    'coupon_valid', v_coupon_valid,
    'coupon_message', v_coupon_message,
    'coupon_discount', v_coupon_discount,
    'coupon_funding_source', case when v_coupon_valid then v_coupon.funding_source else null end,
    'available_points', v_available_points,
    'max_redeemable_points', v_max_redeemable_points,
    'applied_points', v_applied_points,
    'loyalty_discount', v_loyalty_discount,
    'total_discount', round(v_coupon_discount + v_loyalty_discount, 2),
    'platform_contribution', v_platform_share,
    'restaurant_contribution', v_restaurant_share,
    'final_payable_amount', v_final_total
  );
end;
$$;

-- 9. Atomic Order Placement with Coupon & Loyalty Redemption (v2)
create or replace function public.place_demo_order_v2(
  p_student_id uuid,
  p_restaurant_id uuid,
  p_pickup_slot_id uuid,
  p_items jsonb,
  p_payment_method text,
  p_idempotency_key text,
  p_coupon_code text default null,
  p_redeem_points integer default 0,
  p_fulfilment_type text default 'pickup'
)
returns table (
  order_id uuid,
  pickup_code text,
  total_amount numeric,
  payment_status text,
  order_status text,
  discount_amount numeric,
  applied_coupon_code text,
  loyalty_points_redeemed integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.orders%rowtype;
  v_restaurant public.restaurants%rowtype;
  v_slot public.pickup_slots%rowtype;
  v_item jsonb;
  v_menu_item_id uuid;
  v_qty integer;
  v_price numeric(10, 2);
  v_category text;
  v_categories text[] := '{}';
  v_subtotal numeric(10, 2) := 0;
  v_delivery_fee numeric(10, 2) := case when p_fulfilment_type = 'delivery' then 20.00 else 0.00 end;
  v_coupon public.coupons%rowtype;
  v_code text := upper(trim(coalesce(p_coupon_code, '')));
  v_coupon_discount numeric(10, 2) := 0;
  v_student_redemptions integer := 0;
  v_prior_orders integer := 0;
  v_loyalty_account public.loyalty_accounts%rowtype;
  v_rules public.loyalty_rules%rowtype;
  v_max_redeemable_points integer := 0;
  v_applied_points integer := 0;
  v_loyalty_discount numeric(10, 2) := 0;
  v_platform_share numeric(10, 2) := 0;
  v_restaurant_share numeric(10, 2) := 0;
  v_final_total numeric(10, 2) := 0;
  v_order_id uuid;
  v_pickup_code text;
  v_payment_status text;
begin
  if p_student_id is null then
    raise exception 'Student ID is required.' using errcode = '28000';
  end if;

  if p_payment_method not in ('upi_simulated', 'cash_on_pickup') then
    raise exception 'Invalid payment method.' using errcode = '22023';
  end if;

  if p_idempotency_key is not null and length(trim(p_idempotency_key)) > 0 then
    select * into v_existing
    from public.orders
    where idempotency_key = p_idempotency_key;

    if found then
      return query
      select
        v_existing.id,
        v_existing.pickup_code,
        v_existing.total_amount,
        v_existing.payment_status,
        v_existing.order_status,
        v_existing.discount_amount,
        v_existing.applied_coupon_code,
        v_existing.loyalty_points_redeemed;
      return;
    end if;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart cannot be empty.' using errcode = '22023';
  end if;

  select * into v_restaurant
  from public.restaurants
  where id = p_restaurant_id;

  if not found or not v_restaurant.is_active or coalesce(v_restaurant.approval_status, 'approved') <> 'approved' then
    raise exception 'Selected restaurant is not active or approved.' using errcode = '22023';
  end if;

  -- Compute authoritative subtotal
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
    v_qty := (v_item ->> 'quantity')::integer;

    if v_qty is null or v_qty <= 0 then
      raise exception 'Item quantity must be at least 1.' using errcode = '22023';
    end if;

    select mi.price, mi.category into v_price, v_category
    from public.menu_items mi
    where mi.id = v_menu_item_id
      and mi.restaurant_id = p_restaurant_id
      and mi.is_available = true
      and coalesce(mi.is_archived, false) = false;

    if not found then
      raise exception 'Menu item % is unavailable.', v_menu_item_id using errcode = '22023';
    end if;

    v_subtotal := v_subtotal + round(v_price * v_qty, 2);
    v_categories := array_append(v_categories, lower(v_category));
  end loop;

  -- Atomic Coupon Validation & Lock
  if length(v_code) > 0 then
    select * into v_coupon
    from public.coupons
    where upper(code) = v_code
    for update;

    if not found or not v_coupon.is_active then
      raise exception 'Coupon "%" is invalid or inactive.', v_code using errcode = '22023';
    end if;
    if v_coupon.starts_at > now() or (v_coupon.expires_at is not null and v_coupon.expires_at < now()) then
      raise exception 'Coupon "%" is expired or not active yet.', v_code using errcode = '22023';
    end if;
    if v_coupon.total_redemption_limit is not null and v_coupon.current_redemptions >= v_coupon.total_redemption_limit then
      raise exception 'Coupon "%" has reached its redemption limit.', v_code using errcode = 'P0001';
    end if;
    if v_coupon.campaign_scope in ('subscription', 'group_order') then
      raise exception 'Coupon "%" is not valid for individual orders.', v_code using errcode = '22023';
    end if;
    if v_coupon.restaurant_id is not null and v_coupon.restaurant_id <> p_restaurant_id then
      raise exception 'Coupon "%" is not valid for this restaurant.', v_code using errcode = '22023';
    end if;
    if v_subtotal < v_coupon.min_order_amount then
      raise exception 'Minimum order of ₹% required for coupon "%".', v_coupon.min_order_amount, v_code using errcode = '22023';
    end if;
    if cardinality(v_coupon.applicable_categories) > 0 and not exists (
      select 1 from unnest(v_coupon.applicable_categories) ac where lower(ac) = any(v_categories)
    ) then
      raise exception 'Coupon "%" does not apply to items in your cart.', v_code using errcode = '22023';
    end if;

    select count(*) into v_student_redemptions
    from public.coupon_redemptions
    where coupon_id = v_coupon.id
      and student_id = p_student_id
      and status = 'applied';

    if v_student_redemptions >= v_coupon.per_student_limit then
      raise exception 'You have already reached the redemption limit for coupon "%".', v_code using errcode = 'P0001';
    end if;

    if v_coupon.campaign_scope = 'first_order' then
      select count(*) into v_prior_orders
      from public.orders o
      where o.student_id = p_student_id and o.order_status <> 'cancelled';
      if v_prior_orders > 0 then
        raise exception 'Coupon "%" is valid only on your first order.', v_code using errcode = '22023';
      end if;
    end if;

    if v_coupon.discount_type = 'percentage' then
      v_coupon_discount := round(v_subtotal * (v_coupon.discount_value / 100.0), 2);
      if v_coupon.max_discount_cap is not null then
        v_coupon_discount := least(v_coupon_discount, v_coupon.max_discount_cap);
      end if;
      v_coupon_discount := least(v_coupon_discount, v_subtotal);
    elsif v_coupon.discount_type = 'flat' then
      v_coupon_discount := least(v_coupon.discount_value, v_subtotal);
    elsif v_coupon.discount_type = 'free_delivery' then
      if p_fulfilment_type <> 'delivery' then
        raise exception 'Free delivery coupon requires delivery fulfilment.' using errcode = '22023';
      end if;
      v_coupon_discount := v_delivery_fee;
    end if;

    if v_coupon.funding_source = 'restaurant' then
      v_restaurant_share := v_coupon_discount;
    elsif v_coupon.funding_source = 'shared' then
      v_restaurant_share := round(v_coupon_discount / 2.0, 2);
      v_platform_share := round(v_coupon_discount - v_restaurant_share, 2);
    else
      v_platform_share := v_coupon_discount;
    end if;
  end if;

  -- Atomic Loyalty Points Lock & Redemption
  if coalesce(p_redeem_points, 0) > 0 then
    select * into v_rules from public.loyalty_rules where id = 1;
    insert into public.loyalty_accounts (student_id, available_points)
    values (p_student_id, 0)
    on conflict (student_id) do nothing;

    select * into v_loyalty_account
    from public.loyalty_accounts
    where student_id = p_student_id
    for update;

    v_max_redeemable_points := least(
      v_loyalty_account.available_points,
      floor((greatest(0, (v_subtotal + v_delivery_fee) - v_coupon_discount) * (coalesce(v_rules.max_redeem_percent, 25) / 100.0)) / coalesce(v_rules.point_value_inr, 1.00))::integer
    );

    if p_redeem_points > v_max_redeemable_points then
      raise exception 'Requested % points exceeds maximum redeemable (%).', p_redeem_points, v_max_redeemable_points using errcode = '22023';
    end if;

    v_applied_points := p_redeem_points;
    v_loyalty_discount := round(v_applied_points * coalesce(v_rules.point_value_inr, 1.00), 2);
    v_platform_share := v_platform_share + v_loyalty_discount;
  end if;

  v_final_total := greatest(0, round((v_subtotal + v_delivery_fee) - v_coupon_discount - v_loyalty_discount, 2));

  -- Lock pickup slot
  select * into v_slot
  from public.pickup_slots
  where id = p_pickup_slot_id
  for update;

  if not found or not v_slot.is_active then
    raise exception 'Selected pickup slot is not active.' using errcode = '22023';
  end if;
  if v_slot.current_bookings >= v_slot.capacity then
    raise exception 'Selected pickup slot is full.' using errcode = 'P0001';
  end if;

  v_pickup_code := 'CB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  v_payment_status := case when p_payment_method = 'upi_simulated' then 'paid' else 'pending' end;

  insert into public.orders (
    student_id, restaurant_id, pickup_slot_id,
    total_amount, original_amount, discount_amount, delivery_fee,
    applied_coupon_code, loyalty_points_redeemed, loyalty_discount_amount,
    platform_discount_share, restaurant_discount_share,
    order_status, payment_status, payment_method, pickup_code, idempotency_key
  )
  values (
    p_student_id, p_restaurant_id, p_pickup_slot_id,
    v_final_total, round(v_subtotal + v_delivery_fee, 2), round(v_coupon_discount + v_loyalty_discount, 2), v_delivery_fee,
    case when length(v_code) > 0 then v_code else null end, v_applied_points, v_loyalty_discount,
    v_platform_share, v_restaurant_share,
    'pending', v_payment_status, p_payment_method, v_pickup_code, nullif(trim(p_idempotency_key), '')
  )
  returning id into v_order_id;

  -- Insert order items
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
    v_qty := (v_item ->> 'quantity')::integer;
    select mi.price into v_price from public.menu_items mi where mi.id = v_menu_item_id;
    insert into public.order_items (order_id, menu_item_id, quantity, unit_price, subtotal)
    values (v_order_id, v_menu_item_id, v_qty, v_price, round(v_price * v_qty, 2));
  end loop;

  -- Record coupon redemption & increment counter
  if length(v_code) > 0 then
    update public.coupons
    set current_redemptions = current_redemptions + 1, updated_at = now()
    where id = v_coupon.id;

    insert into public.coupon_redemptions (
      coupon_id, student_id, order_id, restaurant_id,
      discount_source, funding_responsibility,
      original_amount, discount_amount, final_amount,
      restaurant_contribution, platform_contribution, status
    )
    values (
      v_coupon.id, p_student_id, v_order_id, p_restaurant_id,
      'coupon', v_coupon.funding_source,
      round(v_subtotal + v_delivery_fee, 2), v_coupon_discount, v_final_total,
      case when v_coupon.funding_source = 'restaurant' then v_coupon_discount when v_coupon.funding_source = 'shared' then round(v_coupon_discount / 2.0, 2) else 0 end,
      case when v_coupon.funding_source = 'platform' then v_coupon_discount when v_coupon.funding_source = 'shared' then v_coupon_discount - round(v_coupon_discount / 2.0, 2) else 0 end,
      'applied'
    );
  end if;

  -- Deduct redeemed loyalty points & record ledger
  if v_applied_points > 0 then
    update public.loyalty_accounts
    set
      available_points = available_points - v_applied_points,
      lifetime_redeemed = lifetime_redeemed + v_applied_points,
      updated_at = now()
    where student_id = p_student_id;

    insert into public.loyalty_transactions (
      student_id, order_id, tx_type, points, description, idempotency_key
    )
    values (
      p_student_id, v_order_id, 'redeem', -v_applied_points,
      'Redeemed ' || v_applied_points || ' points on order ' || v_pickup_code,
      'redeem:' || v_order_id::text
    );

    insert into public.coupon_redemptions (
      coupon_id, student_id, order_id, restaurant_id,
      discount_source, funding_responsibility,
      original_amount, discount_amount, final_amount,
      restaurant_contribution, platform_contribution, status
    )
    values (
      null, p_student_id, v_order_id, p_restaurant_id,
      'loyalty_points', 'platform',
      round(v_subtotal + v_delivery_fee, 2), v_loyalty_discount, v_final_total,
      0, v_loyalty_discount, 'applied'
    );
  end if;

  update public.pickup_slots
  set current_bookings = current_bookings + 1
  where id = p_pickup_slot_id;

  return query
  select
    v_order_id,
    v_pickup_code,
    v_final_total,
    v_payment_status,
    'pending'::text,
    round(v_coupon_discount + v_loyalty_discount, 2),
    case when length(v_code) > 0 then v_code else null end,
    v_applied_points;
end;
$$;

-- 10. Loyalty Earning & Referral Qualification on Order Completion (Trigger + Idempotent RPC)
create or replace function public.award_loyalty_for_completed_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_rules public.loyalty_rules%rowtype;
  v_points integer := 0;
  v_earn_key text := 'earn:' || p_order_id::text;
  v_referral public.referrals%rowtype;
  v_ref_key_a text;
  v_ref_key_b text;
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found then
    return jsonb_build_object('awarded', false, 'reason', 'order_not_found');
  end if;

  if v_order.order_status <> 'picked_up' then
    return jsonb_build_object('awarded', false, 'reason', 'order_not_completed');
  end if;

  select * into v_rules from public.loyalty_rules where id = 1;
  if v_order.total_amount >= coalesce(v_rules.min_order_for_earn, 50) then
    v_points := floor((v_order.total_amount / 100.0) * coalesce(v_rules.points_per_100_inr, 5))::integer;
  end if;

  if v_points > 0 and not exists (select 1 from public.loyalty_transactions where idempotency_key = v_earn_key) then
    insert into public.loyalty_accounts (student_id, available_points, lifetime_earned)
    values (v_order.student_id, v_points, v_points)
    on conflict (student_id) do update set
      available_points = public.loyalty_accounts.available_points + v_points,
      lifetime_earned = public.loyalty_accounts.lifetime_earned + v_points,
      updated_at = now();

    insert into public.loyalty_transactions (
      student_id, order_id, tx_type, points, description, idempotency_key, expires_at
    )
    values (
      v_order.student_id, v_order.id, 'earn', v_points,
      'Earned ' || v_points || ' points for completed order ' || v_order.pickup_code,
      v_earn_key,
      now() + (coalesce(v_rules.points_expiry_days, 180) || ' days')::interval
    );
  end if;

  -- Qualify pending referral if this student was referred
  select * into v_referral
  from public.referrals
  where referee_id = v_order.student_id
    and status = 'pending'
  for update;

  if found then
    v_ref_key_a := 'ref_referrer:' || v_referral.id::text;
    v_ref_key_b := 'ref_referee:' || v_referral.id::text;

    if not exists (select 1 from public.loyalty_transactions where idempotency_key = v_ref_key_a) then
      insert into public.loyalty_accounts (student_id, available_points, lifetime_earned)
      values (v_referral.referrer_id, v_rules.referral_referrer_points, v_rules.referral_referrer_points)
      on conflict (student_id) do update set
        available_points = public.loyalty_accounts.available_points + v_rules.referral_referrer_points,
        lifetime_earned = public.loyalty_accounts.lifetime_earned + v_rules.referral_referrer_points,
        updated_at = now();

      insert into public.loyalty_transactions (
        student_id, order_id, tx_type, points, description, idempotency_key
      )
      values (
        v_referral.referrer_id, v_order.id, 'referral_bonus', v_rules.referral_referrer_points,
        'Referral bonus for inviting a CampusBite student', v_ref_key_a
      );
    end if;

    if not exists (select 1 from public.loyalty_transactions where idempotency_key = v_ref_key_b) then
      insert into public.loyalty_accounts (student_id, available_points, lifetime_earned)
      values (v_referral.referee_id, v_rules.referral_referee_points, v_rules.referral_referee_points)
      on conflict (student_id) do update set
        available_points = public.loyalty_accounts.available_points + v_rules.referral_referee_points,
        lifetime_earned = public.loyalty_accounts.lifetime_earned + v_rules.referral_referee_points,
        updated_at = now();

      insert into public.loyalty_transactions (
        student_id, order_id, tx_type, points, description, idempotency_key
      )
      values (
        v_referral.referee_id, v_order.id, 'referral_bonus', v_rules.referral_referee_points,
        'Welcome referral bonus on first completed order', v_ref_key_b
      );
    end if;

    update public.referrals
    set
      status = 'rewarded',
      qualifying_order_id = v_order.id,
      referrer_points = v_rules.referral_referrer_points,
      referee_points = v_rules.referral_referee_points,
      rewarded_at = now()
    where id = v_referral.id;
  end if;

  return jsonb_build_object('awarded', true, 'points', v_points);
end;
$$;

create or replace function public.trg_orders_phase16_loyalty_reconcile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_red record;
  v_refund_key text;
begin
  -- Award loyalty points when order reaches picked_up
  if new.order_status = 'picked_up' and old.order_status <> 'picked_up' then
    perform public.award_loyalty_for_completed_order(new.id);
  end if;

  -- Reconcile coupon & loyalty on cancellation
  if new.order_status = 'cancelled' and old.order_status <> 'cancelled' then
    for v_red in
      select * from public.coupon_redemptions
      where order_id = new.id and status = 'applied'
    loop
      update public.coupon_redemptions
      set status = 'reversed', reversed_at = now()
      where id = v_red.id;

      if v_red.coupon_id is not null then
        update public.coupons
        set current_redemptions = greatest(0, current_redemptions - 1), updated_at = now()
        where id = v_red.coupon_id;
      end if;
    end loop;

    if coalesce(new.loyalty_points_redeemed, 0) > 0 then
      v_refund_key := 'refund_redeem:' || new.id::text;
      if not exists (select 1 from public.loyalty_transactions where idempotency_key = v_refund_key) then
        insert into public.loyalty_accounts (student_id, available_points, lifetime_redeemed)
        values (new.student_id, new.loyalty_points_redeemed, 0)
        on conflict (student_id) do update set
          available_points = public.loyalty_accounts.available_points + new.loyalty_points_redeemed,
          lifetime_redeemed = greatest(0, public.loyalty_accounts.lifetime_redeemed - new.loyalty_points_redeemed),
          updated_at = now();

        insert into public.loyalty_transactions (
          student_id, order_id, tx_type, points, description, idempotency_key
        )
        values (
          new.student_id, new.id, 'refund_redeem', new.loyalty_points_redeemed,
          'Refunded ' || new.loyalty_points_redeemed || ' redeemed points for cancelled order ' || new.pickup_code,
          v_refund_key
        );
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_orders_phase16_loyalty_reconcile on public.orders;
create trigger trg_orders_phase16_loyalty_reconcile
  after update of order_status on public.orders
  for each row
  execute function public.trg_orders_phase16_loyalty_reconcile();

-- 11. Student Loyalty, Referrals & Smart Offer Recommendations RPCs
create or replace function public.get_student_loyalty_and_referrals(p_student_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.loyalty_accounts%rowtype;
  v_rules public.loyalty_rules%rowtype;
  v_code text;
begin
  if p_student_id is null then
    raise exception 'Student ID is required';
  end if;

  select * into v_rules from public.loyalty_rules where id = 1;
  select * into v_account from public.loyalty_accounts where student_id = p_student_id;

  select referral_code into v_code
  from public.student_referral_codes
  where student_id = p_student_id;

  if not found then
    v_code := 'CBREF-' || upper(substr(replace(p_student_id::text, '-', ''), 1, 6));
    insert into public.student_referral_codes (student_id, referral_code)
    values (p_student_id, v_code)
    on conflict (student_id) do nothing;
  end if;

  return jsonb_build_object(
    'account', jsonb_build_object(
      'available_points', coalesce(v_account.available_points, 0),
      'lifetime_earned', coalesce(v_account.lifetime_earned, 0),
      'lifetime_redeemed', coalesce(v_account.lifetime_redeemed, 0),
      'point_value_inr', coalesce(v_rules.point_value_inr, 1.00),
      'max_redeem_percent', coalesce(v_rules.max_redeem_percent, 25),
      'points_per_100_inr', coalesce(v_rules.points_per_100_inr, 5)
    ),
    'referral_code', v_code,
    'referral_rules', jsonb_build_object(
      'referrer_points', coalesce(v_rules.referral_referrer_points, 50),
      'referee_points', coalesce(v_rules.referral_referee_points, 30),
      'condition', 'Rewarded after referee completes their first CampusBite order'
    ),
    'transactions', coalesce((
      select jsonb_agg(to_jsonb(t))
      from (
        select id, order_id, tx_type, points, description, expires_at, created_at
        from public.loyalty_transactions
        where student_id = p_student_id
        order by created_at desc
        limit 25
      ) t
    ), '[]'::jsonb),
    'referrals', coalesce((
      select jsonb_agg(to_jsonb(r))
      from (
        select
          ref.id,
          left(coalesce(p.full_name, 'Student'), 2) || '***' as masked_referee,
          ref.status,
          ref.referrer_points,
          ref.created_at,
          ref.rewarded_at
        from public.referrals ref
        left join public.profiles p on p.id = ref.referee_id
        where ref.referrer_id = p_student_id
        order by ref.created_at desc
        limit 20
      ) r
    ), '[]'::jsonb),
    'claimed_referral', (
      select to_jsonb(c)
      from (
        select status, referral_code, referee_points, created_at, rewarded_at
        from public.referrals
        where referee_id = p_student_id
        limit 1
      ) c
    )
  );
end;
$$;

create or replace function public.claim_referral_code(
  p_student_id uuid,
  p_referral_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(coalesce(p_referral_code, '')));
  v_referrer_id uuid;
  v_prior_orders integer;
begin
  if p_student_id is null or length(v_code) = 0 then
    raise exception 'Referral code is required';
  end if;

  select student_id into v_referrer_id
  from public.student_referral_codes
  where upper(referral_code) = v_code;

  if not found then
    raise exception 'Invalid referral code "%".', v_code;
  end if;

  if v_referrer_id = p_student_id then
    raise exception 'Self-referral is not allowed.';
  end if;

  if exists (select 1 from public.referrals where referee_id = p_student_id) then
    raise exception 'You have already claimed a referral code.';
  end if;

  select count(*) into v_prior_orders
  from public.orders
  where student_id = p_student_id and order_status <> 'cancelled';

  if v_prior_orders > 0 then
    raise exception 'Referral codes can only be claimed before your first order.';
  end if;

  insert into public.referrals (referrer_id, referee_id, referral_code, status)
  values (v_referrer_id, p_student_id, v_code, 'pending');

  return jsonb_build_object('claimed', true, 'referral_code', v_code, 'status', 'pending');
end;
$$;

create or replace function public.get_smart_offer_recommendations(p_student_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prior_orders integer := 0;
  v_budget numeric := null;
begin
  if p_student_id is null then
    raise exception 'Student ID is required';
  end if;

  select count(*) into v_prior_orders
  from public.orders
  where student_id = p_student_id and order_status <> 'cancelled';

  select max_budget_inr into v_budget
  from public.student_food_preferences
  where student_id = p_student_id;

  return coalesce((
    select jsonb_agg(to_jsonb(o))
    from (
      select
        c.id,
        c.code,
        c.title,
        c.description,
        c.discount_type,
        c.discount_value,
        c.max_discount_cap,
        c.min_order_amount,
        c.campaign_scope,
        c.funding_source,
        c.restaurant_id,
        r.name as restaurant_name,
        c.expires_at,
        case
          when c.campaign_scope = 'first_order' then 'Eligible for your first CampusBite order'
          when v_budget is not null and c.min_order_amount <= v_budget then 'Fits your ₹' || round(v_budget, 0)::text || ' meal budget'
          when c.expires_at is not null and c.expires_at <= now() + interval '7 days' then 'Expiring soon — redeem before it ends'
          when c.campaign_scope = 'subscription' then 'Exclusive Monthly Dabba subscription benefit'
          when c.campaign_scope = 'group_order' then 'Group & bulk order promotional campaign'
          when c.restaurant_id is not null then 'Participating restaurant offer'
          else 'CampusBite platform-wide offer'
        end as reason
      from public.coupons c
      left join public.restaurants r on r.id = c.restaurant_id
      where c.is_active = true
        and c.starts_at <= now()
        and (c.expires_at is null or c.expires_at > now())
        and (c.total_redemption_limit is null or c.current_redemptions < c.total_redemption_limit)
        and (c.restaurant_id is null or (r.is_active = true and coalesce(r.approval_status, 'approved') = 'approved'))
        and (c.campaign_scope <> 'first_order' or v_prior_orders = 0)
        and (
          select count(*) from public.coupon_redemptions cr
          where cr.coupon_id = c.id and cr.student_id = p_student_id and cr.status = 'applied'
        ) < c.per_student_limit
      order by
        (case when c.campaign_scope = 'first_order' and v_prior_orders = 0 then 0 else 1 end) asc,
        (case when v_budget is not null and c.min_order_amount <= v_budget then 0 else 1 end) asc,
        c.expires_at asc nulls last,
        c.discount_value desc
      limit 12
    ) o
  ), '[]'::jsonb);
end;
$$;

-- 12. Restaurant Owner Coupon Management RPCs (strictly restaurant-funded & owned)
create or replace function public.get_restaurant_coupons(p_owner_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  return coalesce((
    select jsonb_agg(to_jsonb(x))
    from (
      select
        c.*,
        r.name as restaurant_name,
        coalesce((
          select sum(cr.discount_amount)
          from public.coupon_redemptions cr
          where cr.coupon_id = c.id and cr.status = 'applied'
        ), 0) as total_discount_given
      from public.coupons c
      join public.restaurants r on r.id = c.restaurant_id
      where r.owner_id = p_owner_id
        and c.funding_source = 'restaurant'
      order by c.created_at desc
    ) x
  ), '[]'::jsonb);
end;
$$;

create or replace function public.upsert_restaurant_coupon(
  p_owner_id uuid,
  p_restaurant_id uuid,
  p_code text,
  p_title text,
  p_description text,
  p_discount_type text,
  p_discount_value numeric,
  p_max_discount_cap numeric,
  p_min_order_amount numeric,
  p_total_limit integer,
  p_per_student_limit integer,
  p_expires_at timestamptz,
  p_is_active boolean,
  p_coupon_id uuid default null
)
returns public.coupons
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(coalesce(p_code, '')));
  v_row public.coupons%rowtype;
begin
  if not exists (
    select 1 from public.restaurants
    where id = p_restaurant_id and owner_id = p_owner_id
  ) then
    raise exception 'Unauthorized: restaurant does not belong to you.' using errcode = '42501';
  end if;

  if length(v_code) < 3 then
    raise exception 'Coupon code must be at least 3 characters.';
  end if;
  if p_discount_type not in ('percentage', 'flat') then
    raise exception 'Restaurant offers must be percentage or flat discount.';
  end if;
  if p_discount_value <= 0 or (p_discount_type = 'percentage' and p_discount_value > 80) then
    raise exception 'Invalid discount value.';
  end if;

  if p_coupon_id is not null then
    update public.coupons
    set
      title = trim(p_title),
      description = coalesce(trim(p_description), ''),
      discount_type = p_discount_type,
      discount_value = p_discount_value,
      max_discount_cap = p_max_discount_cap,
      min_order_amount = greatest(0, coalesce(p_min_order_amount, 0)),
      total_redemption_limit = p_total_limit,
      per_student_limit = greatest(1, coalesce(p_per_student_limit, 1)),
      expires_at = p_expires_at,
      is_active = coalesce(p_is_active, true),
      updated_at = now()
    where id = p_coupon_id
      and restaurant_id = p_restaurant_id
      and funding_source = 'restaurant'
    returning * into v_row;

    if not found then
      raise exception 'Restaurant offer not found or cannot edit platform-funded offer.' using errcode = '42501';
    end if;
    return v_row;
  end if;

  insert into public.coupons (
    code, title, description, discount_type, discount_value, max_discount_cap,
    min_order_amount, campaign_scope, funding_source, restaurant_id, created_by,
    total_redemption_limit, per_student_limit, expires_at, is_active
  )
  values (
    v_code, trim(p_title), coalesce(trim(p_description), ''), p_discount_type, p_discount_value, p_max_discount_cap,
    greatest(0, coalesce(p_min_order_amount, 0)), 'restaurant', 'restaurant', p_restaurant_id, p_owner_id,
    p_total_limit, greatest(1, coalesce(p_per_student_limit, 1)), p_expires_at, coalesce(p_is_active, true)
  )
  returning * into v_row;

  return v_row;
end;
$$;

-- 13. Admin Campaigns, Liabilities, Referrals & Abuse Audit RPC
create or replace function public.get_admin_offers_analytics()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  return jsonb_build_object(
    'campaigns', coalesce((
      select jsonb_agg(to_jsonb(c))
      from (
        select
          cp.*,
          r.name as restaurant_name,
          coalesce((
            select sum(cr.discount_amount) from public.coupon_redemptions cr
            where cr.coupon_id = cp.id and cr.status = 'applied'
          ), 0) as total_discount_value,
          coalesce((
            select sum(cr.platform_contribution) from public.coupon_redemptions cr
            where cr.coupon_id = cp.id and cr.status = 'applied'
          ), 0) as platform_funded_total,
          coalesce((
            select sum(cr.restaurant_contribution) from public.coupon_redemptions cr
            where cr.coupon_id = cp.id and cr.status = 'applied'
          ), 0) as restaurant_funded_total
        from public.coupons cp
        left join public.restaurants r on r.id = cp.restaurant_id
        order by cp.created_at desc
      ) c
    ), '[]'::jsonb),
    'loyalty_summary', jsonb_build_object(
      'total_outstanding_points', coalesce((select sum(available_points) from public.loyalty_accounts), 0),
      'total_lifetime_earned', coalesce((select sum(lifetime_earned) from public.loyalty_accounts), 0),
      'total_lifetime_redeemed', coalesce((select sum(lifetime_redeemed) from public.loyalty_accounts), 0),
      'estimated_liability_inr', coalesce((select sum(available_points) from public.loyalty_accounts), 0)
    ),
    'referral_summary', jsonb_build_object(
      'total_referrals', (select count(*) from public.referrals),
      'rewarded_referrals', (select count(*) from public.referrals where status = 'rewarded'),
      'pending_referrals', (select count(*) from public.referrals where status = 'pending')
    ),
    'abuse_audit', coalesce((
      select jsonb_agg(to_jsonb(a))
      from (
        select
          cr.student_id,
          p.email as student_email,
          count(*) filter (where cr.status = 'applied') as applied_count,
          count(*) filter (where cr.status = 'reversed') as reversed_count,
          coalesce(sum(cr.discount_amount) filter (where cr.status = 'applied'), 0) as total_discount_claimed
        from public.coupon_redemptions cr
        left join public.profiles p on p.id = cr.student_id
        group by cr.student_id, p.email
        having count(*) filter (where cr.status = 'reversed') >= 2
           or count(*) filter (where cr.status = 'applied') >= 5
        order by reversed_count desc, applied_count desc
        limit 20
      ) a
    ), '[]'::jsonb)
  );
end;
$$;

grant select on public.coupons, public.loyalty_rules to anon, authenticated;
grant select on public.loyalty_accounts, public.loyalty_transactions, public.coupon_redemptions, public.student_referral_codes, public.referrals to authenticated;
grant execute on function public.preview_checkout_offers(uuid, uuid, jsonb, text, integer, text) to anon, authenticated;
grant execute on function public.place_demo_order_v2(uuid, uuid, uuid, jsonb, text, text, text, integer, text) to anon, authenticated;
grant execute on function public.award_loyalty_for_completed_order(uuid) to anon, authenticated;
grant execute on function public.get_student_loyalty_and_referrals(uuid) to anon, authenticated;
grant execute on function public.claim_referral_code(uuid, text) to anon, authenticated;
grant execute on function public.get_smart_offer_recommendations(uuid) to anon, authenticated;
grant execute on function public.get_restaurant_coupons(uuid) to anon, authenticated;
grant execute on function public.upsert_restaurant_coupon(uuid, uuid, text, text, text, text, numeric, numeric, numeric, integer, integer, timestamptz, boolean, uuid) to anon, authenticated;
grant execute on function public.get_admin_offers_analytics() to anon, authenticated;
