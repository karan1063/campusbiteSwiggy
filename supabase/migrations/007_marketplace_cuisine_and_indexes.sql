-- CampusBite Migration 007: Marketplace Cuisine & Search/Filter Indexes
-- Safe, additive, non-destructive migration.

alter table public.restaurants
  add column if not exists cuisine text not null default 'Indian';

-- Set cuisine for the 4 original demo restaurants
update public.restaurants set cuisine = 'North Indian'
where id = '11111111-1111-4111-8111-111111111101';

update public.restaurants set cuisine = 'South Indian'
where id = '11111111-1111-4111-8111-111111111102';

update public.restaurants set cuisine = 'Chinese & Asian'
where id = '11111111-1111-4111-8111-111111111103';

update public.restaurants set cuisine = 'Healthy & Cafe'
where id = '11111111-1111-4111-8111-111111111104';

-- Indexes for marketplace search, filtering, and pagination
create index if not exists idx_restaurants_cuisine on public.restaurants(cuisine);
create index if not exists idx_restaurants_name on public.restaurants(name);
create index if not exists idx_menu_items_category on public.menu_items(category);
create index if not exists idx_menu_items_price on public.menu_items(price);
create index if not exists idx_menu_items_is_available on public.menu_items(is_available);
