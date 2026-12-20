-- CampusBite Migration 010: Phase 8 Restaurant Menu, Pricing & Availability Management
-- Safe, additive, non-destructive migration.

-- 1. Add updated_at to menu_items with automatic trigger
alter table public.menu_items
  add column if not exists updated_at timestamptz not null default now();

create or replace function public.set_menu_item_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_menu_items_updated_at on public.menu_items;
create trigger trg_menu_items_updated_at
  before update on public.menu_items
  for each row
  execute function public.set_menu_item_updated_at();

-- 2. Configure Supabase Storage bucket 'food-images' (5MB limit, JPEG/PNG/WebP)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'food-images',
  'food-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Public read access for food-images
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'food_images_public_read'
  ) then
    create policy "food_images_public_read"
      on storage.objects for select
      using (bucket_id = 'food-images');
  end if;
end $$;

-- Upload/update access for food-images (path scoped under restaurants/<uuid>/...)
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'food_images_restaurant_upload'
  ) then
    create policy "food_images_restaurant_upload"
      on storage.objects for insert
      with check (
        bucket_id = 'food-images'
        and (storage.foldername(name))[1] = 'restaurants'
      );
  end if;
end $$;

-- 3. Owner-scoped Menu Management RPCs
create or replace function public.get_owner_restaurants(p_owner_id uuid)
returns setof public.restaurants
language sql
stable
security definer
set search_path = public
as $$
  select *
  from public.restaurants
  where owner_id = p_owner_id
  order by created_at asc, name asc;
$$;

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
  order by mi.updated_at desc, mi.name asc;
$$;

create or replace function public.create_restaurant_menu_item(
  p_owner_id uuid,
  p_restaurant_id uuid,
  p_name text,
  p_description text,
  p_price numeric,
  p_category text,
  p_image_url text,
  p_is_available boolean
)
returns public.menu_items
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_owner boolean;
  v_dup boolean;
  v_created public.menu_items%rowtype;
begin
  select exists(
    select 1 from public.restaurants
    where id = p_restaurant_id and owner_id = p_owner_id
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'You do not own this restaurant.' using errcode = '42501';
  end if;

  if length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'Food name is required.' using errcode = '22023';
  end if;

  if p_price is null or p_price <= 0 then
    raise exception 'Price must be greater than zero.' using errcode = '22023';
  end if;

  select exists(
    select 1 from public.menu_items
    where restaurant_id = p_restaurant_id
      and lower(trim(name)) = lower(trim(p_name))
  ) into v_dup;

  if v_dup then
    raise exception 'An item with this name already exists in this restaurant.'
      using errcode = '23505';
  end if;

  insert into public.menu_items (
    restaurant_id,
    name,
    description,
    price,
    category,
    image_url,
    is_available
  )
  values (
    p_restaurant_id,
    trim(p_name),
    trim(coalesce(p_description, '')),
    round(p_price, 2),
    coalesce(nullif(trim(p_category), ''), 'Main Course'),
    nullif(trim(coalesce(p_image_url, '')), ''),
    coalesce(p_is_available, true)
  )
  returning * into v_created;

  return v_created;
end;
$$;

create or replace function public.update_restaurant_menu_item(
  p_owner_id uuid,
  p_item_id uuid,
  p_name text,
  p_description text,
  p_price numeric,
  p_category text,
  p_image_url text,
  p_is_available boolean
)
returns public.menu_items
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated public.menu_items%rowtype;
begin
  if length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'Food name is required.' using errcode = '22023';
  end if;

  if p_price is null or p_price <= 0 then
    raise exception 'Price must be greater than zero.' using errcode = '22023';
  end if;

  update public.menu_items mi
  set
    name = trim(p_name),
    description = trim(coalesce(p_description, '')),
    price = round(p_price, 2),
    category = coalesce(nullif(trim(p_category), ''), mi.category),
    image_url = nullif(trim(coalesce(p_image_url, '')), ''),
    is_available = coalesce(p_is_available, mi.is_available)
  from public.restaurants r
  where mi.id = p_item_id
    and r.id = mi.restaurant_id
    and r.owner_id = p_owner_id
  returning mi.* into v_updated;

  if not found then
    raise exception 'Menu item not found or access denied.' using errcode = '42501';
  end if;

  return v_updated;
end;
$$;

create or replace function public.bulk_update_menu_availability(
  p_owner_id uuid,
  p_item_ids uuid[],
  p_is_available boolean
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if p_item_ids is null or array_length(p_item_ids, 1) is null then
    return 0;
  end if;

  update public.menu_items mi
  set is_available = p_is_available
  from public.restaurants r
  where mi.id = any(p_item_ids)
    and r.id = mi.restaurant_id
    and r.owner_id = p_owner_id;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

grant execute on function public.get_owner_restaurants(uuid) to anon, authenticated;
grant execute on function public.get_restaurant_menu_items_for_owner(uuid, uuid) to anon, authenticated;
grant execute on function public.create_restaurant_menu_item(uuid, uuid, text, text, numeric, text, text, boolean) to anon, authenticated;
grant execute on function public.update_restaurant_menu_item(uuid, uuid, text, text, numeric, text, text, boolean) to anon, authenticated;
grant execute on function public.bulk_update_menu_availability(uuid, uuid[], boolean) to anon, authenticated;
