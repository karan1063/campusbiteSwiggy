export type MealPeriodKey =
  | "breakfast"
  | "lunch"
  | "snacks"
  | "evening_snacks"
  | "dinner";

export type DietType = "veg" | "non_veg" | "egg";

export type RegionalCuisine =
  | "North Indian"
  | "South Indian"
  | "Central Indian"
  | "West Indian"
  | "East Indian"
  | "Street Food"
  | "Indo-Chinese"
  | "Cafe & Fast Food";

export interface FoodCatalogueItem {
  slug: string;
  name: string;
  category: string;
  subcategory: string;
  regionalCuisine: RegionalCuisine;
  mealPeriods: MealPeriodKey[];
  dietType: DietType;
  description: string;
  searchKeywords: string[];
  imageUrl: string;
  isBhopalPilot?: boolean;
  isActive: boolean;
}

function item(
  slug: string,
  name: string,
  category: string,
  subcategory: string,
  regionalCuisine: RegionalCuisine,
  mealPeriods: MealPeriodKey[],
  dietType: DietType,
  description: string,
  searchKeywords: string[],
  imageUrl: string,
  isBhopalPilot = false
): FoodCatalogueItem {
  return {
    slug,
    name,
    category,
    subcategory,
    regionalCuisine,
    mealPeriods,
    dietType,
    description,
    searchKeywords,
    imageUrl,
    isBhopalPilot,
    isActive: true,
  };
}

/**
 * Master Indian Food Catalogue (120+ dishes across North, South, Central/Bhopal,
 * West, East, Street Food, Indo-Chinese, and Cafe/Fast Food).
 * Separate from individual restaurant menu_items; used for meal-period mapping,
 * multilingual/synonym search, and catalogue-level fallback imagery.
 */
export const INDIAN_FOOD_CATALOGUE: readonly FoodCatalogueItem[] = [
  // ======================== BREAKFAST (NORTH & CENTRAL) ========================
  item("bhopali-poha", "Bhopali Poha", "Poha", "Morning Poha", "Central Indian", ["breakfast", "evening_snacks"], "veg", "Flattened rice tempered with mustard seeds, curry leaves, sev, and lemon.", ["poha", "kanda poha", "bhopali poha", "indori poha", "pohe"], "/images/food/poha-upma.jpg", true),
  item("poha-jalebi", "Poha Jalebi", "Poha", "Morning Combo", "Central Indian", ["breakfast"], "veg", "Classic Bhopal breakfast pairing spiced poha with crispy hot jalebi.", ["poha", "jalebi", "poha jalebi", "bhopali breakfast"], "/images/food/poha-upma.jpg", true),
  item("kanda-poha", "Kanda Poha", "Poha", "Morning Poha", "West Indian", ["breakfast", "evening_snacks"], "veg", "Onion poha topped with peanuts, coriander, and crunchy sev.", ["poha", "kanda poha", "onion poha"], "/images/food/poha-upma.jpg"),
  item("aloo-paratha", "Aloo Paratha", "Paratha", "Stuffed Paratha", "North Indian", ["breakfast"], "veg", "Whole-wheat flatbread stuffed with spiced mashed potatoes, served with curd.", ["aloo paratha", "paratha", "aalu paratha", "stuffed paratha"], "/images/food/paratha.jpg"),
  item("gobi-paratha", "Gobi Paratha", "Paratha", "Stuffed Paratha", "North Indian", ["breakfast"], "veg", "Crispy paratha filled with grated cauliflower and ajwain.", ["gobi paratha", "gobhi paratha", "paratha"], "/images/food/paratha.jpg"),
  item("paneer-paratha", "Paneer Paratha", "Paratha", "Stuffed Paratha", "North Indian", ["breakfast"], "veg", "Protein-rich cottage cheese stuffed paratha served with butter & pickle.", ["paneer paratha", "paratha", "cottage cheese paratha"], "/images/food/paratha.jpg"),
  item("bedmi-puri", "Bedmi Puri & Aloo", "Puri Sabzi", "Morning Puri", "North Indian", ["breakfast"], "veg", "Crisp spiced urad dal puris served with tangy potato curry.", ["bedmi puri", "puri sabzi", "poori", "breakfast"], "/images/food/chole-bhature.jpg"),
  item("bhopali-kachori", "Bhopali Kachori", "Kachori", "Crispy Kachori", "Central Indian", ["breakfast", "snacks", "evening_snacks"], "veg", "Flaky spiced dal-stuffed kachori served with tamarind & mint chutney.", ["kachori", "dal kachori", "pyaaz kachori", "bhopali kachori"], "/images/food/samosa.jpg", true),
  item("puri-sabzi", "Puri Sabzi", "Puri Sabzi", "Morning Puri", "North Indian", ["breakfast"], "veg", "Hot puffed wheat puris paired with homestyle jeera aloo sabzi.", ["puri sabzi", "poori bhaji", "aloo puri"], "/images/food/chole-bhature.jpg"),
  item("besan-chilla", "Besan Chilla", "Chilla", "Healthy Breakfast", "North Indian", ["breakfast"], "veg", "Savory gram-flour pancake with onions, green chillies, and coriander.", ["besan chilla", "cheela", "chilla", "healthy breakfast"], "/images/food/uttapam.jpg"),
  item("moong-dal-chilla", "Moong Dal Chilla", "Chilla", "Healthy Breakfast", "North Indian", ["breakfast"], "veg", "High-protein green moong lentil crepe served with mint chutney.", ["moong dal chilla", "moong chilla", "cheela"], "/images/food/uttapam.jpg"),
  item("masala-dalia", "Vegetable Dalia", "Healthy Breakfast", "Porridge", "North Indian", ["breakfast"], "veg", "Warm cracked wheat porridge cooked with seasonal vegetables.", ["dalia", "daliya", "porridge", "healthy breakfast"], "/images/food/poha-upma.jpg"),
  item("chole-bhature", "Chole Bhature", "Meals", "Punjabi Classic", "North Indian", ["breakfast", "lunch"], "veg", "Fluffy fried bhature served with spicy Amritsari chickpea curry.", ["chole bhature", "chhole bhature", "bhature", "chole"], "/images/food/chole-bhature.jpg"),

  // ======================== BREAKFAST (SOUTH INDIAN) ========================
  item("idli-sambar", "Idli Sambar", "Idli", "Steamed Tiffin", "South Indian", ["breakfast", "dinner"], "veg", "Soft steamed rice cakes served with hot drumstick sambar and coconut chutney.", ["idli", "idli sambar", "steamed idli", "tiffin"], "/images/food/idli-sambar.jpg"),
  item("masala-dosa", "Masala Dosa", "Uttapam", "Crispy Dosa", "South Indian", ["breakfast", "lunch", "dinner"], "veg", "Golden fermented rice crepe filled with spiced potato masala.", ["masala dosa", "dosa", "south indian"], "/images/food/masala-dosa.jpg"),
  item("plain-dosa", "Plain Roast Dosa", "Uttapam", "Crispy Dosa", "South Indian", ["breakfast", "dinner"], "veg", "Crisp golden dosa served with trio of chutneys and sambar.", ["plain dosa", "sada dosa", "dosa", "roast dosa"], "/images/food/masala-dosa.jpg"),
  item("mysore-dosa", "Mysore Masala Dosa", "Uttapam", "Crispy Dosa", "South Indian", ["breakfast", "lunch", "dinner"], "veg", "Crisp dosa layered with spicy Mysore red garlic chutney and potato filling.", ["mysore dosa", "mysore masala dosa", "dosa"], "/images/food/masala-dosa.jpg"),
  item("onion-uttapam", "Onion Tomato Uttapam", "Uttapam", "Thick Pancake", "South Indian", ["breakfast", "dinner"], "veg", "Thick savory rice-lentil pancake topped with onions, tomatoes, and chillies.", ["uttapam", "uthappam", "onion uttapam"], "/images/food/uttapam.jpg"),
  item("medu-vada", "Crispy Medu Vada", "Idli", "Fried Tiffin", "South Indian", ["breakfast"], "veg", "Crunchy urad dal doughnuts served with coconut chutney and sambar.", ["medu vada", "vada", "wada", "idli vada"], "/images/food/medu-vada.jpg"),
  item("ven-pongal", "Ghee Ven Pongal", "Idli", "South Tiffin", "South Indian", ["breakfast"], "veg", "Comforting rice and moong dal pongal tempered with ghee, pepper, and cashews.", ["pongal", "ven pongal", "khara pongal"], "/images/food/poha-upma.jpg"),
  item("rava-upma", "Rava Vegetable Upma", "Poha", "South Tiffin", "South Indian", ["breakfast"], "veg", "Roasted semolina cooked with mustard seeds, curry leaves, and veggies.", ["upma", "rava upma", "suji upma"], "/images/food/poha-upma.jpg"),
  item("appam-stew", "Appam with Veg Stew", "Uttapam", "Kerala Breakfast", "South Indian", ["breakfast", "dinner"], "veg", "Lacy fermented rice hoppers served with mild coconut milk vegetable stew.", ["appam", "kerala appam", "stew"], "/images/food/uttapam.jpg"),
  item("puttu-kadala", "Puttu & Kadala Curry", "Idli", "Kerala Breakfast", "South Indian", ["breakfast"], "veg", "Steamed rice-coconut cylinders served with spiced black chickpea curry.", ["puttu", "kadala", "kerala breakfast"], "/images/food/idli-sambar.jpg"),

  // ======================== BREAKFAST (WEST & EAST & QUICK) ========================
  item("methi-thepla", "Methi Thepla & Curd", "Paratha", "Gujarati Breakfast", "West Indian", ["breakfast"], "veg", "Spiced fenugreek flatbreads served with fresh curd and mango pickle.", ["thepla", "methi thepla", "gujarati"], "/images/food/paratha.jpg"),
  item("khaman-dhokla", "Khaman Dhokla", "Chaat", "Steamed Snack", "West Indian", ["breakfast", "snacks", "evening_snacks"], "veg", "Soft spongy gram-flour cakes tempered with mustard seeds and green chillies.", ["dhokla", "khaman", "khaman dhokla", "gujarati"], "/images/food/poha-upma.jpg"),
  item("khandvi", "Gujarati Khandvi", "Chaat", "Steamed Snack", "West Indian", ["breakfast", "snacks"], "veg", "Delicate rolled gram-flour spirals garnished with coconut and sesame.", ["khandvi", "gujarati snack"], "/images/food/poha-upma.jpg"),
  item("misal-pav", "Spicy Misal Pav", "Chaat", "Maharashtrian", "West Indian", ["breakfast", "snacks", "evening_snacks"], "veg", "Sprouted moth bean curry topped with farsan, served with buttered pav.", ["misal pav", "misal", "maharashtrian"], "/images/food/misal-pav.jpg"),
  item("vada-pav", "Mumbai Vada Pav", "Rolls", "Street Classic", "West Indian", ["breakfast", "snacks", "evening_snacks"], "veg", "Crisp spiced potato vada inside soft pav with dry garlic chutney.", ["vada pav", "wada pav", "batata vada"], "/images/food/pav-bhaji.jpg"),
  item("kutchi-dabeli", "Kutchi Dabeli", "Chaat", "Street Classic", "West Indian", ["breakfast", "snacks", "evening_snacks"], "veg", "Sweet-spicy potato filling in buttered pav with peanuts, pomegranate, and sev.", ["dabeli", "kutchi dabeli"], "/images/food/pav-bhaji.jpg"),
  item("luchi-aloo-dum", "Luchi & Aloor Dom", "Puri Sabzi", "Bengali Classic", "East Indian", ["breakfast", "lunch"], "veg", "Puffed golden Bengali luchis paired with slow-cooked baby potato curry.", ["luchi", "aloo dum", "aloor dom", "bengali"], "/images/food/bengali-meal.jpg"),
  item("bread-omelette", "Masala Bread Omelette", "Sandwich", "Quick Breakfast", "Cafe & Fast Food", ["breakfast", "evening_snacks"], "egg", "Fluffy two-egg masala omelette toasted with buttered bread slices.", ["bread omelette", "omelette", "egg toast", "anda bread"], "/images/food/grilled-sandwich.jpg"),
  item("veg-club-sandwich", "Veg Club Sandwich", "Sandwich", "Cafe Sandwich", "Cafe & Fast Food", ["breakfast", "snacks", "evening_snacks"], "veg", "Three-layer fresh vegetable sandwich with mint chutney and mayo.", ["veg sandwich", "club sandwich", "sandwich"], "/images/food/grilled-sandwich.jpg"),
  item("grilled-cheese-sandwich", "Bombay Grilled Sandwich", "Sandwich", "Grilled Sandwich", "Cafe & Fast Food", ["breakfast", "snacks", "evening_snacks"], "veg", "Crisp toasted sandwich stuffed with spiced potato, veggies, and melted cheese.", ["grilled sandwich", "bombay sandwich", "cheese sandwich"], "/images/food/grilled-sandwich.jpg"),
  item("butter-jam-toast", "Bread Butter & Toast", "Sandwich", "Quick Breakfast", "Cafe & Fast Food", ["breakfast"], "veg", "Crisp golden toast with Amul butter and fruit jam.", ["toast", "bread butter", "jam toast"], "/images/food/grilled-sandwich.jpg"),
  item("banana-shake", "Fresh Banana Shake", "Tea & Coffee", "Breakfast Shake", "Cafe & Fast Food", ["breakfast", "evening_snacks"], "veg", "Creamy blended banana smoothie with chilled milk and honey.", ["banana shake", "shake", "milkshake"], "/images/food/milkshake-icecream.jpg"),
  item("masala-chai", "Adrak Masala Chai", "Tea & Coffee", "Hot Beverage", "North Indian", ["breakfast", "evening_snacks"], "veg", "Freshly brewed Assam tea infused with crushed ginger and cardamom.", ["chai", "masala chai", "tea", "adrak chai"], "/images/food/masala-chai.jpg"),
  item("filter-coffee", "South Indian Filter Coffee", "Tea & Coffee", "Hot Beverage", "South Indian", ["breakfast", "evening_snacks"], "veg", "Froth-topped decoction coffee brewed with milk.", ["coffee", "filter coffee", "kaapi"], "/images/food/masala-chai.jpg"),
  item("kesar-badam-milk", "Hot Kesar Badam Milk", "Tea & Coffee", "Hot Beverage", "North Indian", ["breakfast", "dinner"], "veg", "Warm saffron and almond milk.", ["milk", "badam milk", "kesar milk"], "/images/food/masala-chai.jpg"),

  // ======================== LUNCH & DINNER (NORTH & CENTRAL) ========================
  item("classic-veg-thali", "Classic Veg Thali", "Thali", "Complete Meal", "North Indian", ["lunch", "dinner"], "veg", "Complete meal with dal, seasonal sabzi, paneer, 3 rotis, rice, salad, and sweet.", ["veg thali", "thali", "indian thali", "lunch thali"], "/images/food/veg-thali.jpg", true),
  item("student-mini-thali", "Student Mini Thali", "Thali", "Budget Meal", "North Indian", ["lunch", "dinner"], "veg", "Value campus meal with dal fry, one sabzi, 3 rotis, and steamed rice.", ["mini thali", "student thali", "budget meal", "thali"], "/images/food/veg-thali.jpg", true),
  item("gujarati-thali", "Surti Gujarati Thali", "Thali", "Regional Thali", "West Indian", ["lunch", "dinner"], "veg", "Authentic Gujarati thali with dal, kadhi, two shaak, rotli, rice, and farsan.", ["gujarati thali", "thali", "surti thali"], "/images/food/gujarati-thali.jpg"),
  item("dal-bafla", "Malwa Dal Bafla", "Thali", "MP Special", "Central Indian", ["lunch", "dinner"], "veg", "Boiled and baked wheat baflas dipped in ghee, served with dal, kadhi, and laddu.", ["dal bafla", "bafla", "mp special", "bhopal"], "/images/food/dal-baati.jpg", true),
  item("dal-bati-churma", "Rajasthani Dal Bati Churma", "Thali", "Regional Thali", "West Indian", ["lunch", "dinner"], "veg", "Crisp baked wheat batis with panchmel dal and sweet churma.", ["dal bati", "dal baati", "churma", "rajasthani"], "/images/food/dal-baati.jpg"),
  item("litti-chokha", "Bihari Litti Chokha", "Roti & Sabzi", "Regional Meal", "East Indian", ["lunch", "dinner", "evening_snacks"], "veg", "Roasted sattu-stuffed wheat balls with smoky brinjal-tomato chokha and ghee.", ["litti chokha", "litti", "chokha", "bihari"], "/images/food/dal-baati.jpg", true),
  item("dal-chawal", "Dal Tadka & Rice", "Meals", "Comfort Meal", "North Indian", ["lunch", "dinner"], "veg", "Yellow toor dal tempered with cumin & garlic served with steamed basmati rice.", ["dal rice", "dal chawal", "dal fry rice", "dal tadka"], "/images/food/rajma-chawal.jpg"),
  item("rajma-chawal", "Punjabi Rajma Chawal", "Meals", "Rice Bowl", "North Indian", ["lunch", "dinner"], "veg", "Slow-simmered red kidney bean curry served over fragrant jeera rice.", ["rajma chawal", "rajma rice", "rajma rice bowl", "rajma"], "/images/food/rajma-chawal.jpg"),
  item("chole-chawal", "Amritsari Chole Chawal", "Meals", "Rice Bowl", "North Indian", ["lunch", "dinner"], "veg", "Tangy Punjabi chickpea masala served with steamed rice and pickled onions.", ["chole chawal", "chole rice", "chhole chawal", "chole rice bowl"], "/images/food/rajma-chawal.jpg"),
  item("kadhi-chawal", "Pakora Kadhi Chawal", "Meals", "Comfort Meal", "North Indian", ["lunch", "dinner"], "veg", "Tangy yogurt-besan curry with soft onion pakoras and steamed rice.", ["kadhi chawal", "kadhi rice", "kadhi"], "/images/food/curd-lemon-rice.jpg"),
  item("roti-sabzi-meal", "Phulka Roti & Sabzi", "Roti & Sabzi", "Homestyle Meal", "North Indian", ["lunch", "dinner"], "veg", "4 soft whole-wheat phulkas served with seasonal home-style dry & gravy sabzi.", ["roti sabzi", "phulka", "roti", "sabzi"], "/images/food/roti-naan.jpg"),
  item("paneer-butter-masala-roti", "Paneer Butter Masala & Roti", "North Indian", "Paneer Special", "North Indian", ["lunch", "dinner"], "veg", "Rich tomato-cashew paneer gravy paired with buttered tandoori rotis.", ["paneer butter masala", "paneer", "butter paneer", "roti"], "/images/food/paneer-butter-masala.jpg"),
  item("shahi-paneer", "Shahi Paneer", "North Indian", "Paneer Special", "North Indian", ["lunch", "dinner"], "veg", "Creamy royal paneer curry infused with cardamom and saffron.", ["shahi paneer", "paneer", "north indian"], "/images/food/paneer-butter-masala.jpg"),
  item("kadai-paneer", "Kadai Paneer", "North Indian", "Paneer Special", "North Indian", ["lunch", "dinner"], "veg", "Wok-tossed cottage cheese with bell peppers and freshly ground kadai spices.", ["kadai paneer", "karahi paneer", "paneer"], "/images/food/paneer-butter-masala.jpg"),
  item("dal-makhani", "Dal Makhani", "North Indian", "Slow-Cooked Dal", "North Indian", ["lunch", "dinner"], "veg", "Overnight-simmered black urad lentils finished with butter and cream.", ["dal makhani", "black dal", "dal"], "/images/food/dal-makhani.jpg"),
  item("jeera-rice", "Jeera Basmati Rice", "Rice Meals", "Rice", "North Indian", ["lunch", "dinner"], "veg", "Fluffy basmati rice tempered with roasted cumin seeds and ghee.", ["jeera rice", "cumin rice", "rice"], "/images/food/fried-rice.jpg"),
  item("veg-pulao", "Matar Veg Pulao", "Biryani", "Pulao", "North Indian", ["lunch", "dinner"], "veg", "Aromatic spiced basmati rice cooked with green peas, carrots, and whole spices.", ["veg pulao", "pulao", "pulav"], "/images/food/biryani.jpg"),
  item("mix-veg-curry", "Mix Veg Handi", "Roti & Sabzi", "Vegetable Curry", "North Indian", ["lunch", "dinner"], "veg", "Seasonal vegetables cooked in spiced onion-tomato masala.", ["mix veg", "mixed vegetable", "sabzi"], "/images/food/paneer-butter-masala.jpg"),
  item("aloo-gobi", "Homestyle Aloo Gobi", "Roti & Sabzi", "Dry Sabzi", "North Indian", ["lunch", "dinner"], "veg", "Cauliflower florets and potatoes sauteed with turmeric, cumin, and ginger.", ["aloo gobi", "aloo gobhi", "sabzi"], "/images/food/roti-naan.jpg"),
  item("moong-khichdi", "Ghee Dal Khichdi", "Meals", "Light Dinner", "Central Indian", ["lunch", "dinner"], "veg", "Soothing rice and yellow moong lentil khichdi tempered with desi ghee and jeera.", ["khichdi", "dal khichdi", "light meal"], "/images/food/curd-lemon-rice.jpg"),
  item("butter-garlic-naan", "Butter Garlic Naan", "Roti & Sabzi", "Tandoor Breads", "North Indian", ["lunch", "dinner"], "veg", "Soft tandoor-baked naan brushed with garlic butter.", ["naan", "garlic naan", "butter naan", "roti"], "/images/food/roti-naan.jpg"),

  // ======================== LUNCH & DINNER (SOUTH & EAST & NON-VEG) ========================
  item("south-indian-meals", "Full South Indian Meals", "South Indian", "Traditional Meals", "South Indian", ["lunch", "dinner"], "veg", "Steamed rice with sambar, rasam, kootu, poriyal, curd, appalam, and pickle.", ["south indian meals", "south meals", "meals", "thali"], "/images/food/veg-thali.jpg"),
  item("sambar-rice", "Sambar Sadam (Rice)", "South Indian", "Rice Meal", "South Indian", ["lunch", "dinner"], "veg", "Warm comforting rice simmered with lentil-tamarind sambar and veggies.", ["sambar rice", "sambar sadam", "south indian"], "/images/food/curd-lemon-rice.jpg"),
  item("curd-rice", "Tempered Curd Rice", "South Indian", "Rice Meal", "South Indian", ["lunch", "dinner"], "veg", "Cooling yogurt rice tempered with mustard seeds, curry leaves, and pomegranate.", ["curd rice", "thayir sadam", "dahi chawal"], "/images/food/curd-lemon-rice.jpg"),
  item("lemon-rice", "South Lemon Rice", "South Indian", "Rice Meal", "South Indian", ["lunch", "dinner"], "veg", "Tangy turmeric rice tossed with roasted peanuts, curry leaves, and lemon juice.", ["lemon rice", "chitranna"], "/images/food/curd-lemon-rice.jpg"),
  item("rasam-rice", "Pepper Rasam Rice", "South Indian", "Rice Meal", "South Indian", ["lunch", "dinner"], "veg", "Spiced tamarind-pepper rasam mixed with hot steamed rice.", ["rasam rice", "rasam"], "/images/food/curd-lemon-rice.jpg"),
  item("veg-dum-biryani", "Subz Veg Dum Biryani", "Biryani", "Veg Biryani", "North Indian", ["lunch", "dinner"], "veg", "Fragrant saffron basmati rice layered with marinated vegetables and mint raita.", ["veg biryani", "biryani", "dum biryani"], "/images/food/biryani.jpg"),
  item("paneer-biryani", "Hyderabadi Paneer Biryani", "Biryani", "Veg Biryani", "South Indian", ["lunch", "dinner"], "veg", "Spiced paneer cubes layered with long-grain basmati rice and caramelized onions.", ["paneer biryani", "biryani"], "/images/food/biryani.jpg"),
  item("chicken-dum-biryani", "Hyderabadi Chicken Biryani", "Biryani", "Non-Veg Biryani", "South Indian", ["lunch", "dinner"], "non_veg", "Slow-dum cooked chicken and aromatic basmati rice served with mirchi ka salan.", ["chicken biryani", "biryani", "dum biryani"], "/images/food/biryani.jpg"),
  item("egg-biryani", "Masala Egg Biryani", "Biryani", "Egg Biryani", "South Indian", ["lunch", "dinner"], "egg", "Spiced boiled eggs layered with fragrant biryani rice and raita.", ["egg biryani", "anda biryani", "biryani"], "/images/food/biryani.jpg"),
  item("egg-curry-rice", "Dhaba Egg Curry & Rice", "Meals", "Egg Meal", "North Indian", ["lunch", "dinner"], "egg", "Two boiled eggs simmered in spiced onion-tomato gravy with steamed rice.", ["egg curry", "egg curry rice", "anda curry"], "/images/food/rajma-chawal.jpg"),
  item("chicken-curry-rice", "Homestyle Chicken Curry & Rice", "Meals", "Non-Veg Meal", "North Indian", ["lunch", "dinner"], "non_veg", "Tender chicken pieces in homestyle curry served with steamed rice.", ["chicken curry", "chicken curry rice", "chicken"], "/images/food/biryani.jpg"),
  item("fish-curry-rice", "Bengali Fish Curry & Rice", "Meals", "East Indian Meal", "East Indian", ["lunch", "dinner"], "non_veg", "Mustard-tomato fish curry served with steamed gobindobhog/basmati rice.", ["fish curry", "machher jhol", "bengali meal"], "/images/food/bengali-meal.jpg"),
  item("bengali-veg-meal", "Bengali Shukto & Rice Meal", "Thali", "East Indian Meal", "East Indian", ["lunch", "dinner"], "veg", "Traditional Bengali platter with rice, moong dal, aloo posto, and chutney.", ["bengali meal", "bengali thali"], "/images/food/bengali-meal.jpg"),

  // ======================== INDO-CHINESE (LUNCH / SNACKS / DINNER) ========================
  item("veg-fried-rice", "Classic Veg Fried Rice", "Chinese", "Indo-Chinese", "Indo-Chinese", ["lunch", "dinner"], "veg", "Wok-tossed basmati rice with crunchy veggies, soy, and spring onions.", ["fried rice", "veg fried rice", "chinese"], "/images/food/fried-rice.jpg"),
  item("veg-hakka-noodles", "Veg Hakka Noodles", "Chinese", "Indo-Chinese", "Indo-Chinese", ["lunch", "snacks", "evening_snacks", "dinner"], "veg", "Stir-fried noodles tossed with cabbage, bell peppers, and garlic.", ["hakka noodles", "noodles", "chowmein", "chinese"], "/images/food/hakka-noodles.jpg"),
  item("veg-manchurian", "Veg Manchurian Gravy", "Chinese", "Indo-Chinese", "Indo-Chinese", ["lunch", "dinner"], "veg", "Crispy vegetable dumplings simmered in tangy garlic-soy sauce.", ["manchurian", "veg manchurian", "chinese"], "/images/food/manchurian.jpg"),
  item("steamed-veg-momos", "Steamed Veg Momos", "Momos", "Himalayan Street", "Indo-Chinese", ["snacks", "evening_snacks"], "veg", "Juicy steamed dumplings stuffed with spiced cabbage & carrots, served with fiery red chutney.", ["momos", "momo", "steamed momos"], "/images/food/momos.jpg"),
  item("kurkure-fried-momos", "Kurkure Fried Momos", "Momos", "Crispy Momos", "Indo-Chinese", ["snacks", "evening_snacks"], "veg", "Crunchy golden-fried momos served with spicy schezwan dip.", ["fried momos", "kurkure momos", "momos", "momo"], "/images/food/momos.jpg"),
  item("veg-spring-roll", "Crispy Veg Spring Roll", "Rolls", "Indo-Chinese", "Indo-Chinese", ["snacks", "evening_snacks"], "veg", "Golden fried pastry rolls stuffed with julienned veggies and noodles.", ["spring roll", "spring rolls", "chinese"], "/images/food/spring-rolls.jpg"),
  item("masala-maggi", "Campus Masala Maggi", "Maggi", "Hostel Favourite", "Cafe & Fast Food", ["snacks", "evening_snacks"], "veg", "Hot soupy or dry masala noodles with green peas and butter.", ["maggi", "masala maggi", "noodles"], "/images/food/hakka-noodles.jpg"),

  // ======================== SNACKS & EVENING SNACKS (STREET FOOD & CHAAT) ========================
  item("aloo-tikki-chaat", "Aloo Tikki Chaat", "Chaat", "Delhi Street Chaat", "Street Food", ["evening_snacks"], "veg", "Crisp spiced potato patties topped with curd, tamarind, mint chutney, and sev.", ["aloo tikki", "aloo tikki chaat", "tikki", "chaat"], "/images/food/aloo-tikki.jpg", true),
  item("punjabi-samosa", "Crispy Punjabi Samosa", "Samosa", "Hot Samosa", "Street Food", ["breakfast", "snacks", "evening_snacks"], "veg", "Flaky golden pastry filled with spiced potatoes and peas, served with chutney.", ["samosa", "samose", "punjabi samosa"], "/images/food/samosa.jpg", true),
  item("bread-pakora", "Paneer Bread Pakora", "Samosa", "Hot Pakora", "Street Food", ["breakfast", "snacks", "evening_snacks"], "veg", "Gram-flour battered stuffed bread fritters served with green chutney.", ["bread pakora", "pakora", "pakoda"], "/images/food/samosa.jpg"),
  item("onion-pakora", "Kanda Bhajji / Pakora", "Chaat", "Monsoon Snack", "Street Food", ["snacks", "evening_snacks"], "veg", "Crispy spiced onion fritters paired with cutting chai.", ["pakora", "bhajji", "onion pakora", "pakoda"], "/images/food/samosa.jpg"),
  item("aloo-chaat", "Crispy Delhi Aloo Chaat", "Chaat", "Street Chaat", "Street Food", ["snacks", "evening_snacks"], "veg", "Fried potato cubes tossed with chaat masala, lemon juice, and chutneys.", ["aloo chaat", "chaat"], "/images/food/aloo-tikki.jpg"),
  item("pani-puri", "Pani Puri / Golgappa", "Chaat", "Street Chaat", "Street Food", ["snacks", "evening_snacks"], "veg", "Crisp puris with spiced potato-chickpea filling and tangy mint-tamarind water.", ["pani puri", "golgappa", "puchka", "paani puri"], "/images/food/pani-puri.jpg"),
  item("sev-puri", "Mumbai Sev Puri", "Chaat", "Street Chaat", "Street Food", ["snacks", "evening_snacks"], "veg", "Flat puris loaded with potatoes, chutneys, onions, and crunchy nylon sev.", ["sev puri", "chaat"], "/images/food/bhel-puri.jpg"),
  item("bhel-puri", "Bombay Bhel Puri", "Chaat", "Street Chaat", "Street Food", ["snacks", "evening_snacks"], "veg", "Puffed rice tossed with tangy tamarind chutney, sev, peanuts, and coriander.", ["bhel puri", "bhel", "chaat"], "/images/food/bhel-puri.jpg"),
  item("dahi-puri", "Dahi Sev Puri", "Chaat", "Street Chaat", "Street Food", ["snacks", "evening_snacks"], "veg", "Puri shells filled with chilled sweet yogurt, chutneys, and sev.", ["dahi puri", "dahi sev puri", "chaat"], "/images/food/pani-puri.jpg"),
  item("papdi-chaat", "Dahi Papdi Chaat", "Chaat", "Street Chaat", "Street Food", ["snacks", "evening_snacks"], "veg", "Crisp papdis topped with spiced potatoes, chilled curd, and sweet-tangy chutneys.", ["papdi chaat", "papri chaat", "chaat"], "/images/food/bhel-puri.jpg"),
  item("dahi-vada", "Bhopali Dahi Vada", "Chaat", "MP Street Chaat", "Central Indian", ["snacks", "evening_snacks"], "veg", "Soft lentil dumplings soaked in creamy spiced curd with roasted cumin & tamarind.", ["dahi vada", "dahi bhalla", "chaat"], "/images/food/medu-vada.jpg", true),
  item("pav-bhaji", "Butter Pav Bhaji", "Chaat", "Mumbai Street", "West Indian", ["snacks", "evening_snacks"], "veg", "Rich mashed vegetable bhaji topped with Amul butter, served with toasted pav.", ["pav bhaji", "pao bhaji", "bhaji pav"], "/images/food/pav-bhaji.jpg"),
  item("corn-chaat", "Masala Sweet Corn Chaat", "Chaat", "Light Snack", "Street Food", ["snacks", "evening_snacks"], "veg", "Steamed sweet corn tossed with butter, chaat masala, lime, and coriander.", ["corn chaat", "sweet corn", "masala corn"], "/images/food/bhel-puri.jpg"),
  item("roasted-corn", "Bhutta / Roasted Corn", "Chaat", "Campus Snack", "Street Food", ["evening_snacks"], "veg", "Char-grilled corn rubbed with lemon and spiced masala.", ["roasted corn", "bhutta", "corn"], "/images/food/bhel-puri.jpg"),
  item("bun-maska", "Irani Bun Maska", "Sandwich", "Evening Bakery", "West Indian", ["breakfast", "evening_snacks"], "veg", "Soft sweet milk bun generously slathered with whipped butter.", ["bun maska", "maska bun", "irani chai"], "/images/food/masala-chai.jpg"),

  // ======================== FAST FOOD & CAFE ========================
  item("veg-burger", "Crispy Veg Burger", "Burger", "Campus Burger", "Cafe & Fast Food", ["snacks", "evening_snacks"], "veg", "Golden herb-potato patty with lettuce, tomato, and creamy mayo in a toasted bun.", ["veg burger", "burger", "aloo tikki burger"], "/images/food/veg-burger.jpg"),
  item("cheese-burger", "Double Cheese Burger", "Burger", "Campus Burger", "Cafe & Fast Food", ["snacks", "evening_snacks"], "veg", "Crunchy veg patty topped with melted cheddar slice and chipotle sauce.", ["cheese burger", "burger", "cheeseburger"], "/images/food/veg-burger.jpg"),
  item("margherita-pizza", "Classic Margherita Pizza", "Pizza", "Campus Pizza", "Cafe & Fast Food", ["snacks", "evening_snacks"], "veg", "Hand-stretched crust with San Marzano tomato sauce and mozzarella cheese.", ["margherita pizza", "pizza", "cheese pizza"], "/images/food/margherita-pizza.jpg"),
  item("farmhouse-pizza", "Veggie Farmhouse Pizza", "Pizza", "Campus Pizza", "Cafe & Fast Food", ["snacks", "evening_snacks"], "veg", "Loaded with bell peppers, sweet corn, olives, onions, and mozzarella.", ["farmhouse pizza", "veg pizza", "pizza"], "/images/food/farmhouse-pizza.jpg"),
  item("garlic-bread", "Cheesy Garlic Bread", "Pizza", "Sides", "Cafe & Fast Food", ["snacks", "evening_snacks"], "veg", "Toasted baguette slices topped with garlic herb butter and mozzarella.", ["garlic bread", "cheesy garlic bread"], "/images/food/garlic-bread.jpg"),
  item("french-fries", "Classic Salted Fries", "Fries", "Sides", "Cafe & Fast Food", ["snacks", "evening_snacks"], "veg", "Crisp golden potato fries lightly dusted with sea salt.", ["french fries", "fries", "salted fries"], "/images/food/french-fries.jpg"),
  item("peri-peri-fries", "Peri Peri Loaded Fries", "Fries", "Sides", "Cafe & Fast Food", ["snacks", "evening_snacks"], "veg", "Spicy peri-peri dusted fries served with cheese dip.", ["peri peri fries", "fries", "loaded fries"], "/images/food/french-fries.jpg"),
  item("veg-frankie", "Mumbai Veg Frankie", "Rolls", "Wraps & Rolls", "Cafe & Fast Food", ["snacks", "evening_snacks"], "veg", "Soft paratha wrap stuffed with spiced potato-veggie filling and tangy chutney.", ["frankie", "veg frankie", "veg roll", "roll"], "/images/food/paneer-wrap.jpg"),
  item("paneer-tikka-roll", "Paneer Tikka Roll", "Rolls", "Wraps & Rolls", "North Indian", ["snacks", "evening_snacks", "lunch"], "veg", "Charred paneer tikka wrapped in flaky laccha paratha with mint mayo.", ["paneer roll", "paneer wrap", "kathi roll", "roll"], "/images/food/paneer-wrap.jpg"),
  item("penne-arrabbiata", "Penne Arrabbiata Pasta", "Pasta", "Italian Cafe", "Cafe & Fast Food", ["snacks", "dinner"], "veg", "Penne pasta tossed in spicy garlic-tomato sauce with olives and herbs.", ["pasta", "penne pasta", "red sauce pasta"], "/images/food/pasta.jpg"),
  item("cold-coffee", "Classic Cold Coffee", "Cold Coffee", "Cafe Drink", "Cafe & Fast Food", ["snacks", "evening_snacks"], "veg", "Chilled blended coffee topped with cocoa dust and ice cream.", ["cold coffee", "iced coffee", "frappe"], "/images/food/cold-coffee.jpg"),
  item("fresh-lemon-soda", "Fresh Masala Lemon Soda", "Cold Coffee", "Cooler", "Street Food", ["snacks", "evening_snacks"], "veg", "Sparkling limeade spiced with black salt and roasted cumin.", ["lemon soda", "nimbu pani", "shikanji"], "/images/food/fresh-juice.jpg"),
  item("punjabi-lassi", "Sweet Punjabi Lassi", "Cold Coffee", "Cooler", "North Indian", ["lunch", "evening_snacks"], "veg", "Thick churned yogurt drink topped with malai and pistachios.", ["lassi", "sweet lassi", "mango lassi"], "/images/food/milkshake-icecream.jpg"),
  item("chocolate-milkshake", "Belgian Chocolate Shake", "Cold Coffee", "Shake", "Cafe & Fast Food", ["snacks", "evening_snacks"], "veg", "Rich thick chocolate milkshake topped with choco chips.", ["milkshake", "chocolate shake", "shake"], "/images/food/milkshake-icecream.jpg"),
  item("gulab-jamun", "Hot Gulab Jamun (2 pcs)", "Dessert", "Indian Sweet", "North Indian", ["lunch", "dinner"], "veg", "Soft khoya dumplings soaked in warm cardamom-rose sugar syrup.", ["gulab jamun", "sweet", "dessert"], "/images/food/gulab-jamun.jpg"),
  item("veg-protein-bowl", "Peri-Peri Protein Bowl", "Meals", "Healthy Bowl", "Cafe & Fast Food", ["lunch", "dinner"], "veg", "Herbed rice, grilled paneer, roasted veggies, and garlic hummus.", ["protein bowl", "healthy bowl", "salad bowl"], "/images/food/protein-bowl.jpg"),
  item("tacos-burrito-bowl", "Mexican Burrito Bowl", "Meals", "Fusion Bowl", "Cafe & Fast Food", ["lunch", "dinner"], "veg", "Cilantro-lime rice, black beans, salsa, fajita veggies, and sour cream.", ["burrito bowl", "tacos", "mexican"], "/images/food/tacos-burrito.jpg"),
  item("baked-veg-lasagna", "Baked Vegetable Lasagna", "Pasta", "Italian Meal", "Cafe & Fast Food", ["dinner"], "veg", "Layered pasta sheets with roasted veggies, marinara, and melted mozzarella.", ["lasagna", "italian", "baked pasta"], "/images/food/lasagna.jpg"),
];

/**
 * Finds the best matching catalogue entry for a restaurant menu item
 * based on name + category + description.
 */
export function matchCatalogueItem(
  itemName: string,
  itemCategory = "",
  itemDescription = ""
): FoodCatalogueItem | null {
  const nameLower = itemName.trim().toLowerCase();
  const fullText = `${itemName} ${itemCategory} ${itemDescription}`.toLowerCase();

  // 1. Exact or strong name match first
  for (const cat of INDIAN_FOOD_CATALOGUE) {
    const catName = cat.name.toLowerCase();
    if (nameLower === catName || nameLower.includes(catName)) {
      return cat;
    }
  }

  // 2. Keyword match against name first, then full text
  let best: FoodCatalogueItem | null = null;
  let bestScore = 0;

  for (const cat of INDIAN_FOOD_CATALOGUE) {
    let score = 0;
    for (const kw of cat.searchKeywords) {
      if (nameLower.includes(kw)) {
        score += kw.length * 3;
      } else if (fullText.includes(kw)) {
        score += kw.length;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = cat;
    }
  }

  return bestScore >= 4 ? best : null;
}
