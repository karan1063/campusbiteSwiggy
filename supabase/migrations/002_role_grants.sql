-- CampusBite Role Grants for Supabase anon & authenticated roles
-- RLS policies on every table still enforce row-level access control.

grant usage on schema public to anon, authenticated;

-- Public catalog / pickup slots (read-only for anon, full RLS-gated access for authenticated)
grant select on public.restaurants to anon, authenticated;
grant select on public.menu_items to anon, authenticated;
grant select on public.pickup_slots to anon, authenticated;

-- Authenticated user operations (all strictly gated by RLS & triggers)
grant select, insert, update on public.profiles to authenticated;
grant insert, update on public.restaurants to authenticated;
grant insert, update, delete on public.menu_items to authenticated;
grant insert, update, delete on public.pickup_slots to authenticated;
grant select, insert, update on public.orders to authenticated;
grant select, insert on public.order_items to authenticated;
grant select, insert, update on public.subscriptions to authenticated;
grant select, insert, update on public.subscription_meals to authenticated;
grant select, insert, update on public.group_orders to authenticated;
grant select, insert on public.pickup_verifications to authenticated;
grant select, update on public.notifications to authenticated;

-- Transactional RPC execution
grant execute on function public.get_my_role() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.create_order_with_items(uuid, uuid, jsonb) to authenticated;
grant execute on function public.verify_order_pickup(uuid) to authenticated;
