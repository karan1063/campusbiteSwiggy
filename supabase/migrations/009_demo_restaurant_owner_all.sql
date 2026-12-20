-- CampusBite Migration 009: Link all demo restaurants to the demo restaurant owner account
-- Allows testing incoming orders from any demo restaurant (e.g., Pizza Corner, Biryani House, etc.)
-- using the single demo restaurant login (restaurant@campusbite.demo).

update public.restaurants
set owner_id = '00000000-0000-4000-8000-000000000002'
where owner_id is null;
