"use client";

import { useState, type FormEvent } from "react";
import type {
  DietaryPreference,
  SpicePreference,
  StudentFoodPreferences,
} from "@/types/recommendations";

const DIETARY_OPTIONS: { value: DietaryPreference; label: string; desc: string }[] = [
  { value: "any", label: "All / No Restriction", desc: "Show veg & non-veg options" },
  { value: "vegetarian", label: "Vegetarian", desc: "Excludes meat, fish & eggs" },
  { value: "non_vegetarian", label: "Non-Vegetarian", desc: "Prioritizes non-veg dishes" },
  { value: "jain", label: "Jain", desc: "Veg without onion, garlic or root veg" },
];

const SPICE_OPTIONS: { value: SpicePreference; label: string }[] = [
  { value: "any", label: "Any Spice Level" },
  { value: "mild", label: "Mild" },
  { value: "spicy", label: "Spicy" },
];

const CUISINE_OPTIONS = [
  "South Indian",
  "North Indian",
  "Punjabi",
  "Chinese",
  "Indo-Asian",
  "Italian",
  "Mexican",
  "Street Food",
  "Healthy",
  "Desserts",
  "Beverages",
  "Biryani",
];

const CATEGORY_OPTIONS = [
  "Thali",
  "Rice Bowl",
  "Tiffin",
  "Pizza",
  "Burger",
  "Noodles",
  "Biryani",
  "Chaat",
  "Breakfast",
  "Dessert",
  "Beverage",
];

const BUDGET_PRESETS = [100, 150, 200, 300];

interface FoodPreferencesPanelProps {
  initialPreferences: StudentFoodPreferences;
  onSaved?: (next: StudentFoodPreferences) => void;
  compact?: boolean;
}

export function FoodPreferencesPanel({
  initialPreferences,
  onSaved,
  compact = false,
}: FoodPreferencesPanelProps) {
  const [dietary, setDietary] = useState<DietaryPreference>(
    initialPreferences.dietary_preference
  );
  const [spice, setSpice] = useState<SpicePreference>(
    initialPreferences.spice_preference
  );
  const [cuisines, setCuisines] = useState<string[]>(
    initialPreferences.preferred_cuisines ?? []
  );
  const [categories, setCategories] = useState<string[]>(
    initialPreferences.preferred_categories ?? []
  );
  const [budgetInput, setBudgetInput] = useState<string>(
    initialPreferences.max_budget_inr != null
      ? String(initialPreferences.max_budget_inr)
      : ""
  );
  const [exclusionsInput, setExclusionsInput] = useState<string>(
    (initialPreferences.excluded_ingredients ?? []).join(", ")
  );
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function toggleItem(list: string[], value: string, setter: (next: string[]) => void) {
    if (list.includes(value)) {
      setter(list.filter((item) => item !== value));
    } else {
      setter([...list, value]);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    const parsedBudget =
      budgetInput.trim().length > 0 ? Number(budgetInput.trim()) : null;
    if (
      parsedBudget !== null &&
      (!Number.isFinite(parsedBudget) || parsedBudget <= 0 || parsedBudget > 10000)
    ) {
      setMessage({
        type: "error",
        text: "Please enter a valid budget between ₹1 and ₹10,000.",
      });
      setSaving(false);
      return;
    }

    const excludedIngredients = exclusionsInput
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length > 0);

    try {
      const res = await fetch("/api/student/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dietary_preference: dietary,
          spice_preference: spice,
          preferred_cuisines: cuisines,
          preferred_categories: categories,
          max_budget_inr: parsedBudget,
          excluded_ingredients: excludedIngredients,
        }),
      });
      const payload = (await res.json()) as {
        preferences?: StudentFoodPreferences;
        error?: string;
      };

      if (!res.ok || !payload.preferences) {
        setMessage({
          type: "error",
          text: payload.error ?? "Failed to save preferences.",
        });
      } else {
        setMessage({
          type: "success",
          text: "Food preferences saved! Recommendations updated.",
        });
        onSaved?.(payload.preferences);
      }
    } catch {
      setMessage({
        type: "error",
        text: "Network error while saving preferences.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    setResetting(true);
    setMessage(null);
    try {
      const res = await fetch("/api/student/preferences", { method: "DELETE" });
      const payload = (await res.json()) as {
        preferences?: StudentFoodPreferences;
        error?: string;
      };
      if (!res.ok || !payload.preferences) {
        setMessage({
          type: "error",
          text: payload.error ?? "Failed to reset preferences.",
        });
      } else {
        setDietary("any");
        setSpice("any");
        setCuisines([]);
        setCategories([]);
        setBudgetInput("");
        setExclusionsInput("");
        setMessage({
          type: "success",
          text: "Preferences reset to defaults.",
        });
        onSaved?.(payload.preferences);
      }
    } catch {
      setMessage({
        type: "error",
        text: "Network error while resetting preferences.",
      });
    } finally {
      setResetting(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className={`space-y-5 rounded-2xl border border-cb-grey bg-cb-white ${
        compact ? "p-4" : "p-6"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-cb-navy">
            Your Food &amp; Dietary Preferences
          </h2>
          <p className="mt-0.5 text-xs text-cb-navy/65">
            Customize recommendations by diet, spice level, cuisines, and budget.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          disabled={resetting || saving}
          className="rounded-xl border border-cb-grey px-3 py-1.5 text-xs font-semibold text-cb-navy/75 transition-colors hover:border-red-300 hover:text-red-600 disabled:opacity-50"
        >
          {resetting ? "Resetting..." : "Reset All"}
        </button>
      </div>

      {message ? (
        <div
          role="status"
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            message.type === "success"
              ? "border-cb-teal/40 bg-cb-teal/10 text-cb-teal"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </div>
      ) : null}

      {/* Dietary Preference */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wide text-cb-navy/70">
          Dietary Preference
        </label>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {DIETARY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setDietary(opt.value)}
              className={`rounded-xl border p-3 text-left transition-colors ${
                dietary === opt.value
                  ? "border-cb-orange bg-cb-orange/10 text-cb-navy"
                  : "border-cb-grey bg-cb-warm-white/40 text-cb-navy/80 hover:border-cb-orange/50"
              }`}
            >
              <p className="text-xs font-bold">{opt.label}</p>
              <p className="mt-0.5 text-[11px] text-cb-navy/60">{opt.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Spice & Budget */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wide text-cb-navy/70">
            Spice Preference
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            {SPICE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSpice(opt.value)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  spice === opt.value
                    ? "border-cb-navy bg-cb-navy text-cb-white"
                    : "border-cb-grey bg-cb-white text-cb-navy/80 hover:border-cb-navy/50"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="pref-max-budget"
            className="block text-xs font-bold uppercase tracking-wide text-cb-navy/70"
          >
            Max Meal Budget (&#8377;)
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {BUDGET_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setBudgetInput(String(amt))}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  budgetInput === String(amt)
                    ? "border-cb-teal bg-cb-teal text-cb-white"
                    : "border-cb-grey bg-cb-white text-cb-navy/80 hover:border-cb-teal"
                }`}
              >
                &le; &#8377;{amt}
              </button>
            ))}
            <input
              id="pref-max-budget"
              type="number"
              min={1}
              max={10000}
              placeholder="Custom ₹"
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              className="w-28 rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-1.5 text-xs text-cb-navy outline-none focus:border-cb-orange focus:bg-cb-white"
            />
          </div>
        </div>
      </div>

      {/* Preferred Cuisines */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wide text-cb-navy/70">
          Preferred Cuisines
        </label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {CUISINE_OPTIONS.map((cuisine) => {
            const active = cuisines.includes(cuisine);
            return (
              <button
                key={cuisine}
                type="button"
                onClick={() => toggleItem(cuisines, cuisine, setCuisines)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-cb-orange bg-cb-orange text-cb-white"
                    : "border-cb-grey bg-cb-white text-cb-navy/80 hover:border-cb-orange/60"
                }`}
              >
                {cuisine}
              </button>
            );
          })}
        </div>
      </div>

      {/* Preferred Meal Categories */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wide text-cb-navy/70">
          Preferred Meal Categories
        </label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {CATEGORY_OPTIONS.map((cat) => {
            const active = categories.includes(cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => toggleItem(categories, cat, setCategories)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-cb-teal bg-cb-teal text-cb-white"
                    : "border-cb-grey bg-cb-white text-cb-navy/80 hover:border-cb-teal/60"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional User-Provided Ingredient Exclusions / Allergies */}
      <div>
        <label
          htmlFor="pref-exclusions"
          className="block text-xs font-bold uppercase tracking-wide text-cb-navy/70"
        >
          Food Allergies or Exclusions (Optional, User-Provided)
        </label>
        <input
          id="pref-exclusions"
          type="text"
          value={exclusionsInput}
          onChange={(e) => setExclusionsInput(e.target.value)}
          placeholder="e.g. peanut, mushroom, dairy, shellfish (comma-separated)"
          className="mt-2 w-full rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3.5 py-2 text-xs text-cb-navy outline-none focus:border-cb-orange focus:bg-cb-white"
        />
        <p className="mt-1 text-[11px] text-cb-navy/55">
          Only exclusions you explicitly enter here are applied. CampusBite never
          infers medical conditions or allergies from order history.
        </p>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving || resetting}
          className="rounded-xl bg-cb-orange px-5 py-2.5 text-xs font-bold text-cb-white shadow-xs transition-colors hover:bg-cb-orange/90 disabled:opacity-50"
        >
          {saving ? "Saving Preferences..." : "Save Food Preferences"}
        </button>
      </div>
    </form>
  );
}
