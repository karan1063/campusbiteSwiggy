-- CampusBite Demo Seed Data
-- NOTE: All restaurants, menu items, and pickup slots below are DEMO records
-- for prototype testing only and do not represent actual business partners.

-- ============================================================================
-- 1. DEMO RESTAURANTS (4 fictional campus-area kitchens)
-- ============================================================================

insert into public.restaurants (id, name, description, address, image_url, is_active)
values
  (
    '11111111-1111-4111-8111-111111111101',
    '[DEMO] Spice Route Dabba Kitchen',
    'Demo partner: Homestyle North Indian thalis, rotis, and combo bowls for campus lunch.',
    'Demo Lane 1, Near North Campus Gate',
    '/images/restaurants/spice-route.jpg',
    true
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    '[DEMO] Dakshin Tiffin House',
    'Demo partner: Fresh South Indian dosas, idlis, and millet meal boxes.',
    'Demo Plaza 4, University Road',
    '/images/restaurants/dakshin-tiffin.jpg',
    true
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    '[DEMO] Wok & Bowl Express',
    'Demo partner: Indo-Asian rice bowls, noodles, and quick stir-fry combos.',
    'Demo Hub 9, Hostel Link Road',
    '/images/restaurants/wok-bowl.jpg',
    true
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    '[DEMO] GreenLeaf Campus Cafe',
    'Demo partner: Protein bowls, grilled wraps, and cold beverages.',
    'Demo Block B, Academic Avenue',
    '/images/restaurants/greenleaf-cafe.jpg',
    true
  )
on conflict (id) do nothing;

-- ============================================================================
-- 2. DEMO MENU ITEMS (6 items per restaurant, realistic INR prices)
-- ============================================================================

insert into public.menu_items (id, restaurant_id, name, description, price, category, is_available)
values
  -- Restaurant 1: [DEMO] Spice Route Dabba Kitchen
  ('22222222-2222-4222-8222-222222220101', '11111111-1111-4111-8111-111111111101', 'Classic Veg Thali (Demo)', 'Dal tadka, seasonal sabzi, 3 phulkas, jeera rice, and salad.', 130.00, 'Thali', true),
  ('22222222-2222-4222-8222-222222220102', '11111111-1111-4111-8111-111111111101', 'Paneer Butter Masala Bowl (Demo)', 'Creamy paneer gravy served over steamed basmati rice.', 155.00, 'Rice Bowl', true),
  ('22222222-2222-4222-8222-222222220103', '11111111-1111-4111-8111-111111111101', 'Rajma Chawal Dabba (Demo)', 'Slow-cooked kidney bean curry with spiced jeera rice.', 115.00, 'Rice Bowl', true),
  ('22222222-2222-4222-8222-222222220104', '11111111-1111-4111-8111-111111111101', 'Chole Bhature Combo (Demo)', 'Spiced chickpea curry with 2 fluffy bhature and pickle.', 120.00, 'Combo', true),
  ('22222222-2222-4222-8222-222222220105', '11111111-1111-4111-8111-111111111101', 'Egg Curry & 3 Rotis (Demo)', 'Homestyle spiced egg curry paired with whole wheat rotis.', 140.00, 'Combo', true),
  ('22222222-2222-4222-8222-222222220106', '11111111-1111-4111-8111-111111111101', 'Masala Chaas (Demo)', 'Chilled spiced buttermilk (250 ml).', 35.00, 'Beverage', true),

  -- Restaurant 2: [DEMO] Dakshin Tiffin House
  ('22222222-2222-4222-8222-222222220201', '11111111-1111-4111-8111-111111111102', 'Masala Dosa Meal Box (Demo)', 'Crisp masala dosa with sambar and two chutneys.', 95.00, 'Tiffin', true),
  ('22222222-2222-4222-8222-222222220202', '11111111-1111-4111-8111-111111111102', 'Idli Vada Combo (Demo)', '3 steamed idlis and 1 medu vada with sambar.', 80.00, 'Tiffin', true),
  ('22222222-2222-4222-8222-222222220203', '11111111-1111-4111-8111-111111111102', 'Curd Rice & Pickle Box (Demo)', 'Tempered curd rice with pomegranate and mango pickle.', 85.00, 'Rice Bowl', true),
  ('22222222-2222-4222-8222-222222220204', '11111111-1111-4111-8111-111111111102', 'Ghee Podi Uttapam (Demo)', 'Thick rice-lentil pancake topped with roasted podi.', 110.00, 'Tiffin', true),
  ('22222222-2222-4222-8222-222222220205', '11111111-1111-4111-8111-111111111102', 'Mini South Indian Meals (Demo)', 'Sambar rice, rasam, poriyal, curd, and appalam.', 145.00, 'Thali', true),
  ('22222222-2222-4222-8222-222222220206', '11111111-1111-4111-8111-111111111102', 'Filter Coffee Flask (Demo)', 'Traditional South Indian decoction coffee (200 ml).', 45.00, 'Beverage', true),

  -- Restaurant 3: [DEMO] Wok & Bowl Express
  ('22222222-2222-4222-8222-222222220301', '11111111-1111-4111-8111-111111111103', 'Veg Hakka Noodles Box (Demo)', 'Wok-tossed noodles with crunchy bell peppers and cabbage.', 125.00, 'Noodles', true),
  ('22222222-2222-4222-8222-222222220302', '11111111-1111-4111-8111-111111111103', 'Schezwan Fried Rice & Manchurian (Demo)', 'Spicy fried rice paired with veg manchurian gravy.', 160.00, 'Combo', true),
  ('22222222-2222-4222-8222-222222220303', '11111111-1111-4111-8111-111111111103', 'Chilli Paneer Rice Bowl (Demo)', 'Crispy cottage cheese in chilli garlic sauce over fried rice.', 175.00, 'Rice Bowl', true),
  ('22222222-2222-4222-8222-222222220304', '11111111-1111-4111-8111-111111111103', 'Chicken Teriyaki Rice Bowl (Demo)', 'Glazed grilled chicken with sesame rice and steamed greens.', 195.00, 'Rice Bowl', true),
  ('22222222-2222-4222-8222-222222220305', '11111111-1111-4111-8111-111111111103', 'Veg Spring Rolls (Demo)', '4 crispy vegetable spring rolls with sweet chilli dip.', 95.00, 'Starter', true),
  ('22222222-2222-4222-8222-222222220306', '11111111-1111-4111-8111-111111111103', 'Peach Iced Tea (Demo)', 'Chilled brewed iced tea with peach flavour (300 ml).', 60.00, 'Beverage', true),

  -- Restaurant 4: [DEMO] GreenLeaf Campus Cafe
  ('22222222-2222-4222-8222-222222220401', '11111111-1111-4111-8111-111111111104', 'Peri-Peri Paneer Wrap (Demo)', 'Whole-wheat wrap with grilled paneer, lettuce, and mint mayo.', 135.00, 'Wrap', true),
  ('22222222-2222-4222-8222-222222220402', '11111111-1111-4111-8111-111111111104', 'Grilled Chicken Protein Bowl (Demo)', 'Herb chicken breast, quinoa, roasted veggies, and hummus.', 210.00, 'Bowl', true),
  ('22222222-2222-4222-8222-222222220403', '11111111-1111-4111-8111-111111111104', 'Falafel & Hummus Pita Box (Demo)', 'Crispy chickpea falafel with pita triangles and garlic dip.', 150.00, 'Bowl', true),
  ('22222222-2222-4222-8222-222222220404', '11111111-1111-4111-8111-111111111104', 'Classic Veg Club Sandwich (Demo)', 'Triple-layer toasted sandwich with coleslaw and cheese.', 110.00, 'Sandwich', true),
  ('22222222-2222-4222-8222-222222220405', '11111111-1111-4111-8111-111111111104', 'Peanut Butter Banana Smoothie (Demo)', 'Thick blended oat, banana, and peanut butter shake.', 95.00, 'Beverage', true),
  ('22222222-2222-4222-8222-222222220406', '11111111-1111-4111-8111-111111111104', 'Cold Brew Coffee (Demo)', 'Smooth 18-hour steeped black cold brew (250 ml).', 85.00, 'Beverage', true)
on conflict (id) do nothing;

-- ============================================================================
-- 3. DEMO PICKUP SLOTS (Lunch break windows for today and tomorrow)
-- ============================================================================

insert into public.pickup_slots (pickup_date, start_time, end_time, capacity, current_bookings, is_active)
values
  (current_date, '12:00:00', '12:30:00', 40, 0, true),
  (current_date, '12:30:00', '13:00:00', 60, 0, true),
  (current_date, '13:00:00', '13:30:00', 60, 0, true),
  (current_date, '13:30:00', '14:00:00', 40, 0, true),
  (current_date + 1, '12:00:00', '12:30:00', 40, 0, true),
  (current_date + 1, '12:30:00', '13:00:00', 60, 0, true),
  (current_date + 1, '13:00:00', '13:30:00', 60, 0, true),
  (current_date + 1, '13:30:00', '14:00:00', 40, 0, true)
on conflict (pickup_date, start_time, end_time) do nothing;
