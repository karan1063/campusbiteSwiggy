-- Idempotent Seed for Master Indian Food Catalogue & Meal-Period Mappings
-- Run after 028_indian_food_catalogue.sql

INSERT INTO public.food_catalogue (slug, name, category, subcategory, regional_cuisine, diet_type, description, search_keywords, image_url, is_bhopal_pilot)
VALUES
  ('bhopali-poha', 'Bhopali Poha', 'Poha', 'Morning Poha', 'Central Indian', 'veg', 'Flattened rice tempered with mustard seeds, curry leaves, sev, and lemon.', ARRAY['poha','kanda poha','bhopali poha','indori poha','pohe'], '/images/food/poha-upma.jpg', true),
  ('poha-jalebi', 'Poha Jalebi', 'Poha', 'Morning Combo', 'Central Indian', 'veg', 'Classic Bhopal breakfast pairing spiced poha with crispy hot jalebi.', ARRAY['poha','jalebi','poha jalebi','bhopali breakfast'], '/images/food/poha-upma.jpg', true),
  ('aloo-paratha', 'Aloo Paratha', 'Paratha', 'Stuffed Paratha', 'North Indian', 'veg', 'Whole-wheat flatbread stuffed with spiced mashed potatoes, served with curd.', ARRAY['aloo paratha','paratha','aalu paratha'], '/images/food/paratha.jpg', false),
  ('gobi-paratha', 'Gobi Paratha', 'Paratha', 'Stuffed Paratha', 'North Indian', 'veg', 'Crispy paratha filled with grated cauliflower and ajwain.', ARRAY['gobi paratha','gobhi paratha','paratha'], '/images/food/paratha.jpg', false),
  ('paneer-paratha', 'Paneer Paratha', 'Paratha', 'Stuffed Paratha', 'North Indian', 'veg', 'Protein-rich cottage cheese stuffed paratha served with butter & pickle.', ARRAY['paneer paratha','paratha'], '/images/food/paratha.jpg', false),
  ('bhopali-kachori', 'Bhopali Kachori', 'Kachori', 'Crispy Kachori', 'Central Indian', 'veg', 'Flaky spiced dal-stuffed kachori served with tamarind & mint chutney.', ARRAY['kachori','dal kachori','bhopali kachori'], '/images/food/samosa.jpg', true),
  ('idli-sambar', 'Idli Sambar', 'Idli', 'Steamed Tiffin', 'South Indian', 'veg', 'Soft steamed rice cakes served with hot drumstick sambar and coconut chutney.', ARRAY['idli','idli sambar','tiffin'], '/images/food/idli-sambar.jpg', false),
  ('masala-dosa', 'Masala Dosa', 'Uttapam', 'Crispy Dosa', 'South Indian', 'veg', 'Golden fermented rice crepe filled with spiced potato masala.', ARRAY['masala dosa','dosa','south indian'], '/images/food/masala-dosa.jpg', false),
  ('onion-uttapam', 'Onion Tomato Uttapam', 'Uttapam', 'Thick Pancake', 'South Indian', 'veg', 'Thick savory rice-lentil pancake topped with onions, tomatoes, and chillies.', ARRAY['uttapam','uthappam','onion uttapam'], '/images/food/uttapam.jpg', false),
  ('medu-vada', 'Crispy Medu Vada', 'Idli', 'Fried Tiffin', 'South Indian', 'veg', 'Crunchy urad dal doughnuts served with coconut chutney and sambar.', ARRAY['medu vada','vada','wada'], '/images/food/medu-vada.jpg', false),
  ('misal-pav', 'Spicy Misal Pav', 'Chaat', 'Maharashtrian', 'West Indian', 'veg', 'Sprouted moth bean curry topped with farsan, served with buttered pav.', ARRAY['misal pav','misal'], '/images/food/misal-pav.jpg', false),
  ('classic-veg-thali', 'Classic Veg Thali', 'Thali', 'Complete Meal', 'North Indian', 'veg', 'Complete meal with dal, seasonal sabzi, paneer, 3 rotis, rice, salad, and sweet.', ARRAY['veg thali','thali','indian thali'], '/images/food/veg-thali.jpg', true),
  ('dal-bafla', 'Malwa Dal Bafla', 'Thali', 'MP Special', 'Central Indian', 'veg', 'Boiled and baked wheat baflas dipped in ghee, served with dal, kadhi, and laddu.', ARRAY['dal bafla','bafla','mp special'], '/images/food/dal-baati.jpg', true),
  ('litti-chokha', 'Bihari Litti Chokha', 'Roti & Sabzi', 'Regional Meal', 'East Indian', 'veg', 'Roasted sattu-stuffed wheat balls with smoky brinjal-tomato chokha and ghee.', ARRAY['litti chokha','litti','chokha'], '/images/food/dal-baati.jpg', true),
  ('rajma-chawal', 'Punjabi Rajma Chawal', 'Meals', 'Rice Bowl', 'North Indian', 'veg', 'Slow-simmered red kidney bean curry served over fragrant jeera rice.', ARRAY['rajma chawal','rajma rice','rajma'], '/images/food/rajma-chawal.jpg', false),
  ('chole-bhature', 'Chole Bhature', 'Meals', 'Punjabi Classic', 'North Indian', 'veg', 'Fluffy fried bhature served with spicy Amritsari chickpea curry.', ARRAY['chole bhature','chhole bhature'], '/images/food/chole-bhature.jpg', false),
  ('curd-rice', 'Tempered Curd Rice', 'South Indian', 'Rice Meal', 'South Indian', 'veg', 'Cooling yogurt rice tempered with mustard seeds, curry leaves, and pomegranate.', ARRAY['curd rice','thayir sadam'], '/images/food/curd-lemon-rice.jpg', false),
  ('veg-dum-biryani', 'Subz Veg Dum Biryani', 'Biryani', 'Veg Biryani', 'North Indian', 'veg', 'Fragrant saffron basmati rice layered with marinated vegetables and mint raita.', ARRAY['veg biryani','biryani','dum biryani'], '/images/food/biryani.jpg', false),
  ('chicken-dum-biryani', 'Hyderabadi Chicken Biryani', 'Biryani', 'Non-Veg Biryani', 'South Indian', 'non_veg', 'Slow-dum cooked chicken and aromatic basmati rice served with mirchi ka salan.', ARRAY['chicken biryani','biryani'], '/images/food/biryani.jpg', false),
  ('paneer-butter-masala-roti', 'Paneer Butter Masala & Roti', 'North Indian', 'Paneer Special', 'North Indian', 'veg', 'Rich tomato-cashew paneer gravy paired with buttered tandoori rotis.', ARRAY['paneer butter masala','paneer','roti'], '/images/food/paneer-butter-masala.jpg', false),
  ('dal-makhani', 'Dal Makhani', 'North Indian', 'Slow-Cooked Dal', 'North Indian', 'veg', 'Overnight-simmered black urad lentils finished with butter and cream.', ARRAY['dal makhani','black dal'], '/images/food/dal-makhani.jpg', false),
  ('veg-fried-rice', 'Classic Veg Fried Rice', 'Chinese', 'Indo-Chinese', 'Indo-Chinese', 'veg', 'Wok-tossed basmati rice with crunchy veggies, soy, and spring onions.', ARRAY['fried rice','veg fried rice'], '/images/food/fried-rice.jpg', false),
  ('veg-hakka-noodles', 'Veg Hakka Noodles', 'Chinese', 'Indo-Chinese', 'Indo-Chinese', 'veg', 'Stir-fried noodles tossed with cabbage, bell peppers, and garlic.', ARRAY['hakka noodles','noodles','chowmein'], '/images/food/hakka-noodles.jpg', false),
  ('veg-manchurian', 'Veg Manchurian Gravy', 'Chinese', 'Indo-Chinese', 'Indo-Chinese', 'veg', 'Crispy vegetable dumplings simmered in tangy garlic-soy sauce.', ARRAY['manchurian','veg manchurian'], '/images/food/manchurian.jpg', false),
  ('steamed-veg-momos', 'Steamed Veg Momos', 'Momos', 'Himalayan Street', 'Indo-Chinese', 'veg', 'Juicy steamed dumplings stuffed with spiced cabbage & carrots, served with fiery red chutney.', ARRAY['momos','momo','steamed momos'], '/images/food/momos.jpg', false),
  ('aloo-tikki-chaat', 'Aloo Tikki Chaat', 'Chaat', 'Delhi Street Chaat', 'Street Food', 'veg', 'Crisp spiced potato patties topped with curd, tamarind, mint chutney, and sev.', ARRAY['aloo tikki','aloo tikki chaat','tikki'], '/images/food/aloo-tikki.jpg', true),
  ('punjabi-samosa', 'Crispy Punjabi Samosa', 'Samosa', 'Hot Samosa', 'Street Food', 'veg', 'Flaky golden pastry filled with spiced potatoes and peas, served with chutney.', ARRAY['samosa','samose'], '/images/food/samosa.jpg', true),
  ('pani-puri', 'Pani Puri / Golgappa', 'Chaat', 'Street Chaat', 'Street Food', 'veg', 'Crisp puris with spiced potato-chickpea filling and tangy mint-tamarind water.', ARRAY['pani puri','golgappa','puchka'], '/images/food/pani-puri.jpg', false),
  ('bhel-puri', 'Bombay Bhel Puri', 'Chaat', 'Street Chaat', 'Street Food', 'veg', 'Puffed rice tossed with tangy tamarind chutney, sev, peanuts, and coriander.', ARRAY['bhel puri','bhel'], '/images/food/bhel-puri.jpg', false),
  ('pav-bhaji', 'Butter Pav Bhaji', 'Chaat', 'Mumbai Street', 'West Indian', 'veg', 'Rich mashed vegetable bhaji topped with Amul butter, served with toasted pav.', ARRAY['pav bhaji','pao bhaji'], '/images/food/pav-bhaji.jpg', false),
  ('veg-burger', 'Crispy Veg Burger', 'Burger', 'Campus Burger', 'Cafe & Fast Food', 'veg', 'Golden herb-potato patty with lettuce, tomato, and creamy mayo in a toasted bun.', ARRAY['veg burger','burger'], '/images/food/veg-burger.jpg', false),
  ('margherita-pizza', 'Classic Margherita Pizza', 'Pizza', 'Campus Pizza', 'Cafe & Fast Food', 'veg', 'Hand-stretched crust with San Marzano tomato sauce and mozzarella cheese.', ARRAY['margherita pizza','pizza'], '/images/food/margherita-pizza.jpg', false),
  ('french-fries', 'Classic Salted Fries', 'Fries', 'Sides', 'Cafe & Fast Food', 'veg', 'Crisp golden potato fries lightly dusted with sea salt.', ARRAY['french fries','fries'], '/images/food/french-fries.jpg', false),
  ('masala-chai', 'Adrak Masala Chai', 'Tea & Coffee', 'Hot Beverage', 'North Indian', 'veg', 'Freshly brewed Assam tea infused with crushed ginger and cardamom.', ARRAY['chai','masala chai','tea'], '/images/food/masala-chai.jpg', false),
  ('cold-coffee', 'Classic Cold Coffee', 'Cold Coffee', 'Cafe Drink', 'Cafe & Fast Food', 'veg', 'Chilled blended coffee topped with cocoa dust and ice cream.', ARRAY['cold coffee','iced coffee'], '/images/food/cold-coffee.jpg', false)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  subcategory = EXCLUDED.subcategory,
  regional_cuisine = EXCLUDED.regional_cuisine,
  diet_type = EXCLUDED.diet_type,
  description = EXCLUDED.description,
  search_keywords = EXCLUDED.search_keywords,
  image_url = EXCLUDED.image_url,
  is_bhopal_pilot = EXCLUDED.is_bhopal_pilot;

-- Map catalogue dishes to supported meal periods
INSERT INTO public.food_meal_mappings (food_id, meal_period)
SELECT fc.id, m.meal_period
FROM public.food_catalogue fc
CROSS JOIN LATERAL (
  VALUES
    ('bhopali-poha', 'breakfast'), ('bhopali-poha', 'evening_snacks'),
    ('poha-jalebi', 'breakfast'),
    ('aloo-paratha', 'breakfast'), ('gobi-paratha', 'breakfast'), ('paneer-paratha', 'breakfast'),
    ('bhopali-kachori', 'breakfast'), ('bhopali-kachori', 'snacks'), ('bhopali-kachori', 'evening_snacks'),
    ('idli-sambar', 'breakfast'), ('idli-sambar', 'dinner'),
    ('masala-dosa', 'breakfast'), ('masala-dosa', 'lunch'), ('masala-dosa', 'dinner'),
    ('onion-uttapam', 'breakfast'), ('onion-uttapam', 'dinner'),
    ('medu-vada', 'breakfast'),
    ('misal-pav', 'breakfast'), ('misal-pav', 'snacks'), ('misal-pav', 'evening_snacks'),
    ('classic-veg-thali', 'lunch'), ('classic-veg-thali', 'dinner'),
    ('dal-bafla', 'lunch'), ('dal-bafla', 'dinner'),
    ('litti-chokha', 'lunch'), ('litti-chokha', 'dinner'), ('litti-chokha', 'evening_snacks'),
    ('rajma-chawal', 'lunch'), ('rajma-chawal', 'dinner'),
    ('chole-bhature', 'breakfast'), ('chole-bhature', 'lunch'),
    ('curd-rice', 'lunch'), ('curd-rice', 'dinner'),
    ('veg-dum-biryani', 'lunch'), ('veg-dum-biryani', 'dinner'),
    ('chicken-dum-biryani', 'lunch'), ('chicken-dum-biryani', 'dinner'),
    ('paneer-butter-masala-roti', 'lunch'), ('paneer-butter-masala-roti', 'dinner'),
    ('dal-makhani', 'lunch'), ('dal-makhani', 'dinner'),
    ('veg-fried-rice', 'lunch'), ('veg-fried-rice', 'dinner'),
    ('veg-hakka-noodles', 'lunch'), ('veg-hakka-noodles', 'snacks'), ('veg-hakka-noodles', 'evening_snacks'), ('veg-hakka-noodles', 'dinner'),
    ('veg-manchurian', 'lunch'), ('veg-manchurian', 'dinner'),
    ('steamed-veg-momos', 'snacks'), ('steamed-veg-momos', 'evening_snacks'),
    ('aloo-tikki-chaat', 'evening_snacks'),
    ('punjabi-samosa', 'breakfast'), ('punjabi-samosa', 'snacks'), ('punjabi-samosa', 'evening_snacks'),
    ('pani-puri', 'snacks'), ('pani-puri', 'evening_snacks'),
    ('bhel-puri', 'snacks'), ('bhel-puri', 'evening_snacks'),
    ('pav-bhaji', 'snacks'), ('pav-bhaji', 'evening_snacks'),
    ('veg-burger', 'snacks'), ('veg-burger', 'evening_snacks'),
    ('margherita-pizza', 'snacks'), ('margherita-pizza', 'evening_snacks'),
    ('french-fries', 'snacks'), ('french-fries', 'evening_snacks'),
    ('masala-chai', 'breakfast'), ('masala-chai', 'evening_snacks'),
    ('cold-coffee', 'snacks'), ('cold-coffee', 'evening_snacks')
) AS m(slug, meal_period)
WHERE fc.slug = m.slug
ON CONFLICT (food_id, meal_period) DO NOTHING;
