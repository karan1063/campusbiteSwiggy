-- CampusBite Migration 027: Fix ambiguous "order_status" column reference in place_demo_order_v2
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

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
    v_qty := (v_item ->> 'quantity')::integer;
    select mi.price into v_price from public.menu_items mi where mi.id = v_menu_item_id;
    insert into public.order_items (order_id, menu_item_id, quantity, unit_price, subtotal)
    values (v_order_id, v_menu_item_id, v_qty, v_price, round(v_price * v_qty, 2));
  end loop;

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
