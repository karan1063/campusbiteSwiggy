-- CampusBite Migration 011: Multi-Restaurant Owner Isolation & Safe Item Archive
-- Safe, additive, non-destructive migration.

-- 1. Add is_archived to menu_items so ordered items can be safely archived without breaking order_items
alter table public.menu_items
  add column if not exists is_archived boolean not null default false;

create index if not exists idx_menu_items_not_archived
  on public.menu_items(restaurant_id, is_archived, is_available);

-- 2. Create 3 isolated demo restaurant owner accounts + 1 unassigned owner account
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
values
  (
    '00000000-0000-4000-8000-000000000011',
    '00000000-0000-4000-8000-000000000000',
    'authenticated', 'authenticated',
    'owner-spice@campusbite.demo', '', now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Owner A - Spice Route (Demo)"}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000012',
    '00000000-0000-4000-8000-000000000000',
    'authenticated', 'authenticated',
    'owner-dakshin@campusbite.demo', '', now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Owner B - Dakshin Tiffin (Demo)"}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000013',
    '00000000-0000-4000-8000-000000000000',
    'authenticated', 'authenticated',
    'owner-pizza@campusbite.demo', '', now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Owner C - Campus Pizza (Demo)"}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000014',
    '00000000-0000-4000-8000-000000000000',
    'authenticated', 'authenticated',
    'owner-unassigned@campusbite.demo', '', now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Unassigned Demo Owner (0 Kitchens)"}'::jsonb
  )
on conflict (id) do nothing;

insert into public.profiles (id, full_name, email, role)
values
  ('00000000-0000-4000-8000-000000000011', 'Owner A - Spice Route (Demo)', 'owner-spice@campusbite.demo', 'restaurant'),
  ('00000000-0000-4000-8000-000000000012', 'Owner B - Dakshin Tiffin (Demo)', 'owner-dakshin@campusbite.demo', 'restaurant'),
  ('00000000-0000-4000-8000-000000000013', 'Owner C - Campus Pizza (Demo)', 'owner-pizza@campusbite.demo', 'restaurant'),
  ('00000000-0000-4000-8000-000000000014', 'Unassigned Demo Owner (0 Kitchens)', 'owner-unassigned@campusbite.demo', 'restaurant')
on conflict (id) do nothing;

-- 3. Map Restaurant A, B, C to their dedicated owners (isolated from each other & from restaurant@campusbite.demo)
update public.restaurants
set owner_id = '00000000-0000-4000-8000-000000000011'
where id = '11111111-1111-4111-8111-111111111101';

update public.restaurants
set owner_id = '00000000-0000-4000-8000-000000000012'
where id = '11111111-1111-4111-8111-111111111102';

update public.restaurants
set owner_id = '00000000-0000-4000-8000-000000000013'
where id = '11111111-1111-4111-8111-111111111106';

-- 4. Update get_restaurant_menu_items_for_owner to exclude archived items
create or replace function public.get_restaurant_menu_items_for_owner(
  p_owner_id uuid,
  p_restaurant_id uuid
)
returns setof public.menu_items
language sql
stable
security definer
set search_path = public
as $$
  select mi.*
  from public.menu_items mi
  join public.restaurants r on r.id = mi.restaurant_id
  where r.owner_id = p_owner_id
    and mi.restaurant_id = p_restaurant_id
    and mi.is_archived = false
  order by mi.updated_at desc, mi.name asc;
$$;

-- 5. Safe delete or archive menu item (verifies ownership, preserves historical order_items)
create or replace function public.delete_or_archive_menu_item(
  p_owner_id uuid,
  p_item_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_orders boolean;
  v_is_owner boolean;
begin
  select exists(
    select 1
    from public.menu_items mi
    join public.restaurants r on r.id = mi.restaurant_id
    where mi.id = p_item_id and r.owner_id = p_owner_id
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'Menu item not found or access denied.' using errcode = '42501';
  end if;

  select exists(
    select 1 from public.order_items where menu_item_id = p_item_id
  ) into v_has_orders;

  if v_has_orders then
    update public.menu_items
    set is_available = false,
        is_archived = true
    where id = p_item_id;
    return jsonb_build_object('action', 'archived', 'id', p_item_id);
  else
    delete from public.menu_items
    where id = p_item_id;
    return jsonb_build_object('action', 'deleted', 'id', p_item_id);
  end if;
end;
$$;

-- 6. Scoped restaurant profile update by specific restaurant_id + owner_id
create or replace function public.update_restaurant_profile_by_id(
  p_owner_id uuid,
  p_restaurant_id uuid,
  p_name text,
  p_description text,
  p_cuisine text,
  p_address text,
  p_image_url text,
  p_contact_phone text,
  p_opening_hours text
)
returns public.restaurants
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated public.restaurants%rowtype;
begin
  if length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'Restaurant name is required.' using errcode = '22023';
  end if;

  update public.restaurants
  set
    name = trim(p_name),
    description = trim(coalesce(p_description, '')),
    cuisine = coalesce(nullif(trim(p_cuisine), ''), cuisine),
    address = trim(coalesce(p_address, '')),
    image_url = nullif(trim(coalesce(p_image_url, '')), ''),
    contact_phone = trim(coalesce(p_contact_phone, '')),
    opening_hours = coalesce(nullif(trim(p_opening_hours), ''), opening_hours)
  where id = p_restaurant_id
    and owner_id = p_owner_id
  returning * into v_updated;

  if not found then
    raise exception 'Restaurant not found or access denied.' using errcode = '42501';
  end if;

  return v_updated;
end;
$$;

grant execute on function public.delete_or_archive_menu_item(uuid, uuid) to anon, authenticated;
grant execute on function public.update_restaurant_profile_by_id(uuid, uuid, text, text, text, text, text, text, text) to anon, authenticated;
