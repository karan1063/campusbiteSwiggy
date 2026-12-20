export type DietaryPreference = "any" | "vegetarian" | "non_vegetarian" | "jain";
export type SpicePreference = "any" | "spicy" | "mild";
export type RecommendationFeedbackType =
  | "like"
  | "dislike"
  | "not_interested"
  | "hide"
  | "clear";

export interface StudentFoodPreferences {
  student_id: string;
  dietary_preference: DietaryPreference;
  spice_preference: SpicePreference;
  preferred_cuisines: string[];
  preferred_categories: string[];
  max_budget_inr: number | null;
  excluded_ingredients: string[];
  is_configured: boolean;
  updated_at: string | null;
}

export interface RecommendedFoodItem {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  restaurant_cuisine: string;
  name: string;
  description: string;
  price: number;
  category: string;
  image_url: string | null;
  diet_label: "vegetarian" | "non_vegetarian";
  spice_label: "spicy" | "mild" | "balanced";
  total_score: number;
  pref_score?: number;
  history_score?: number;
  budget_score?: number;
  popularity_score?: number;
  feedback_score?: number;
  reason: string;
  student_feedback_type: Exclude<RecommendationFeedbackType, "clear"> | null;
  campus_order_count?: number;
  student_order_count?: number;
  is_personalized: boolean;
}

export interface RecommendedRestaurantItem {
  id: string;
  name: string;
  description: string;
  cuisine: string;
  address: string;
  image_url: string | null;
  created_at: string;
  previously_ordered: boolean;
  available_item_count: number;
}

export interface RecommendedSubscriptionPlanItem {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  restaurant_cuisine: string;
  restaurant_image: string | null;
  name: string;
  description: string;
  meal_type: "lunch" | "dinner" | "lunch_and_dinner";
  duration_days: number;
  meals_per_week: number;
  meals_included: number;
  price: number;
  supported_options: string;
  per_meal_price: number;
  reason: string;
}

export interface RecommendationsMeta {
  is_personalized: boolean;
  history_order_count: number;
  prefs_configured: boolean;
  effective_dietary: DietaryPreference;
  effective_spice: SpicePreference;
  effective_budget: number | null;
  hidden_count: number;
  has_ratings_data: boolean;
  scoring_formula: {
    preference_match_max: number;
    order_history_max: number;
    budget_match_max: number;
    campus_popularity_max: number;
    feedback_adjustment: string;
    method: string;
  };
}

export interface RecommendationsPayload {
  meta: RecommendationsMeta;
  preferences: StudentFoodPreferences;
  sections: {
    recommendedForYou: RecommendedFoodItem[];
    basedOnPreviousOrders: RecommendedFoodItem[];
    withinYourBudget: RecommendedFoodItem[];
    similarMealsYouMayLike: RecommendedFoodItem[];
    trendingOnCampus: RecommendedFoodItem[];
    newRestaurantsToExplore: RecommendedRestaurantItem[];
    recommendedSubscriptionPlans: RecommendedSubscriptionPlanItem[];
  };
}
