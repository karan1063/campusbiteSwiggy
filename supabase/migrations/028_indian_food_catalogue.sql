-- Phase 19 / India-First Master Indian Food Catalogue & Meal-Period Mapping
-- Idempotent migration: safe to run on existing CampusBite databases.

CREATE TABLE IF NOT EXISTS public.meal_periods (
  key text PRIMARY KEY CHECK (key IN ('breakfast', 'lunch', 'snacks', 'evening_snacks', 'dinner')),
  label text NOT NULL,
  display_order integer NOT NULL DEFAULT 1,
  typical_window text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.meal_periods (key, label, display_order, typical_window)
VALUES
  ('breakfast', 'Breakfast', 1, '07:30 - 10:30'),
  ('lunch', 'Lunch', 2, '12:00 - 15:00'),
  ('snacks', 'Snacks', 3, '15:00 - 17:00'),
  ('evening_snacks', 'Evening Snacks', 4, '17:00 - 19:30'),
  ('dinner', 'Dinner', 5, '19:30 - 22:30')
ON CONFLICT (key) DO UPDATE SET
  label = EXCLUDED.label,
  display_order = EXCLUDED.display_order,
  typical_window = EXCLUDED.typical_window;

CREATE TABLE IF NOT EXISTS public.food_catalogue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL,
  subcategory text NOT NULL DEFAULT '',
  regional_cuisine text NOT NULL,
  diet_type text NOT NULL DEFAULT 'veg' CHECK (diet_type IN ('veg', 'non_veg', 'egg')),
  description text NOT NULL DEFAULT '',
  search_keywords text[] NOT NULL DEFAULT '{}',
  image_url text NOT NULL,
  is_bhopal_pilot boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.food_meal_mappings (
  food_id uuid NOT NULL REFERENCES public.food_catalogue(id) ON DELETE CASCADE,
  meal_period text NOT NULL REFERENCES public.meal_periods(key) ON DELETE CASCADE,
  PRIMARY KEY (food_id, meal_period)
);

ALTER TABLE public.menu_items
  ADD COLUMN IF NOT EXISTS food_catalogue_id uuid REFERENCES public.food_catalogue(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS supported_meal_periods text[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_food_catalogue_slug ON public.food_catalogue (slug);
CREATE INDEX IF NOT EXISTS idx_food_catalogue_category ON public.food_catalogue (category);
CREATE INDEX IF NOT EXISTS idx_food_meal_mappings_meal ON public.food_meal_mappings (meal_period);
CREATE INDEX IF NOT EXISTS idx_menu_items_catalogue_id ON public.menu_items (food_catalogue_id);

ALTER TABLE public.meal_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_catalogue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_meal_mappings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'meal_periods' AND policyname = 'meal_periods_public_read'
  ) THEN
    CREATE POLICY meal_periods_public_read ON public.meal_periods FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'food_catalogue' AND policyname = 'food_catalogue_public_read'
  ) THEN
    CREATE POLICY food_catalogue_public_read ON public.food_catalogue FOR SELECT USING (is_active = true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'food_meal_mappings' AND policyname = 'food_meal_mappings_public_read'
  ) THEN
    CREATE POLICY food_meal_mappings_public_read ON public.food_meal_mappings FOR SELECT USING (true);
  END IF;
END $$;

GRANT SELECT ON public.meal_periods TO anon, authenticated;
GRANT SELECT ON public.food_catalogue TO anon, authenticated;
GRANT SELECT ON public.food_meal_mappings TO anon, authenticated;
