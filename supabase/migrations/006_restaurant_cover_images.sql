-- CampusBite Migration 006: Add cover image URLs for the 4 demo restaurants
-- Safe, non-destructive update of existing demo restaurant records.

update public.restaurants
set image_url = '/images/restaurants/spice-route.jpg'
where id = '11111111-1111-4111-8111-111111111101';

update public.restaurants
set image_url = '/images/restaurants/dakshin-tiffin.jpg'
where id = '11111111-1111-4111-8111-111111111102';

update public.restaurants
set image_url = '/images/restaurants/wok-bowl.jpg'
where id = '11111111-1111-4111-8111-111111111103';

update public.restaurants
set image_url = '/images/restaurants/greenleaf-cafe.jpg'
where id = '11111111-1111-4111-8111-111111111104';
