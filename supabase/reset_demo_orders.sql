-- CampusBite: Reset All Transactional Orders & Test Activity to Zero
-- Preserves: profiles, restaurants, menu_items, pickup_slots, subscription_plans,
-- delivery_partners, coupons, commission_rules, loyalty_rules, and user preferences.

begin;

-- 1. Clear financial, loyalty, coupon, notification, and verification records
delete from public.financial_ledger;
delete from public.restaurant_settlements;
delete from public.coupon_redemptions;
delete from public.loyalty_transactions;
delete from public.loyalty_accounts;
delete from public.referrals;
delete from public.notifications;
delete from public.pickup_audit_events;
delete from public.pickup_verifications;
delete from public.pickup_passes;
delete from public.order_deliveries;

-- 2. Clear individual orders, group orders, and subscriptions
delete from public.order_items;
delete from public.orders;

delete from public.group_cart_items;
delete from public.group_members;
delete from public.group_orders;

delete from public.subscription_events;
delete from public.subscription_meals;
delete from public.subscriptions;

-- 3. Reset slot booking counts & coupon redemption counters to 0
update public.pickup_slots set current_bookings = 0;
update public.coupons set current_redemptions = 0;

commit;

-- Verify counts are 0
select
  (select count(*) from public.orders) as orders_count,
  (select count(*) from public.group_orders) as group_orders_count,
  (select count(*) from public.subscriptions) as subscriptions_count,
  (select count(*) from public.financial_ledger) as ledger_count;
