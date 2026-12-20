"use client";

import { useState, type FormEvent } from "react";
import type { RestaurantRow } from "@/types/database";

interface RestaurantProfileClientProps {
  initialRestaurants: RestaurantRow[];
  initialError: string | null;
}

export function RestaurantProfileClient({
  initialRestaurants,
  initialError,
}: RestaurantProfileClientProps) {
  const [restaurants, setRestaurants] =
    useState<RestaurantRow[]>(initialRestaurants);
  const [selectedId, setSelectedId] = useState(
    initialRestaurants[0]?.id ?? ""
  );

  const activeRestaurant =
    restaurants.find((r) => r.id === selectedId) ?? restaurants[0] ?? null;

  const [name, setName] = useState(activeRestaurant?.name ?? "");
  const [description, setDescription] = useState(
    activeRestaurant?.description ?? ""
  );
  const [cuisine, setCuisine] = useState(activeRestaurant?.cuisine ?? "");
  const [address, setAddress] = useState(activeRestaurant?.address ?? "");
  const [contactPhone, setContactPhone] = useState(
    activeRestaurant?.contact_phone ?? ""
  );
  const [openingHours, setOpeningHours] = useState(
    activeRestaurant?.opening_hours ?? "09:00 AM - 09:00 PM"
  );
  const [imageUrl, setImageUrl] = useState(activeRestaurant?.image_url ?? "");

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  function handleSelectRestaurant(nextId: string) {
    setSelectedId(nextId);
    const next = restaurants.find((r) => r.id === nextId);
    if (!next) return;
    setName(next.name);
    setDescription(next.description);
    setCuisine(next.cuisine ?? "");
    setAddress(next.address);
    setContactPhone(next.contact_phone ?? "");
    setOpeningHours(next.opening_hours ?? "09:00 AM - 09:00 PM");
    setImageUrl(next.image_url ?? "");
    setError(null);
    setSuccessMsg(null);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeRestaurant) return;
    setError(null);
    setSuccessMsg(null);

    if (!name.trim()) {
      setError("Restaurant name is required.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/restaurant/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: activeRestaurant.id,
          name: name.trim(),
          description: description.trim(),
          cuisine: cuisine.trim(),
          address: address.trim(),
          contact_phone: contactPhone.trim(),
          opening_hours: openingHours.trim(),
          image_url: imageUrl.trim() || null,
        }),
      });

      const payload = (await res.json()) as {
        restaurant?: RestaurantRow;
        error?: string;
      };

      if (!res.ok || !payload.restaurant) {
        setError(payload.error ?? "Failed to update restaurant profile.");
        return;
      }

      setRestaurants((prev) =>
        prev.map((r) =>
          r.id === payload.restaurant!.id ? payload.restaurant! : r
        )
      );
      setSuccessMsg("Restaurant profile updated successfully.");
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setIsSaving(false);
    }
  }

  if (!activeRestaurant) {
    return (
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-8 text-center">
        <p className="text-base font-bold text-cb-navy">
          No restaurant assigned to this owner account
        </p>
        <p className="mt-1 text-xs text-cb-navy/65">
          {error ??
            "Ask an administrator to assign your account as owner_id on a restaurant record."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-cb-navy">Restaurant Profile</h1>
        <p className="text-xs text-cb-navy/65">
          Update your kitchen details visible to students across CampusBite
        </p>
      </div>

      {restaurants.length > 1 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-cb-grey bg-cb-white p-4">
          <label
            htmlFor="profile-restaurant-select"
            className="text-xs font-semibold text-cb-navy"
          >
            Editing Restaurant:
          </label>
          <select
            id="profile-restaurant-select"
            value={activeRestaurant.id}
            onChange={(e) => handleSelectRestaurant(e.target.value)}
            className="flex-1 rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-2 text-sm font-semibold text-cb-navy outline-none focus:border-cb-orange sm:max-w-md"
          >
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="rest-name"
              className="block text-xs font-semibold text-cb-navy"
            >
              Restaurant Name
            </label>
            <input
              id="rest-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-cb-grey px-3.5 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
            />
          </div>

          <div>
            <label
              htmlFor="rest-cuisine"
              className="block text-xs font-semibold text-cb-navy"
            >
              Cuisine Type
            </label>
            <input
              id="rest-cuisine"
              type="text"
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              className="mt-1 w-full rounded-xl border border-cb-grey px-3.5 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="rest-desc"
            className="block text-xs font-semibold text-cb-navy"
          >
            Description
          </label>
          <textarea
            id="rest-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 w-full rounded-xl border border-cb-grey px-3.5 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="rest-address"
              className="block text-xs font-semibold text-cb-navy"
            >
              Location / Address
            </label>
            <input
              id="rest-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1 w-full rounded-xl border border-cb-grey px-3.5 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
            />
          </div>

          <div>
            <label
              htmlFor="rest-phone"
              className="block text-xs font-semibold text-cb-navy"
            >
              Contact Phone
            </label>
            <input
              id="rest-phone"
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+91 98XXXXXXXX"
              className="mt-1 w-full rounded-xl border border-cb-grey px-3.5 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
            />
          </div>

          <div>
            <label
              htmlFor="rest-hours"
              className="block text-xs font-semibold text-cb-navy"
            >
              Opening Hours
            </label>
            <input
              id="rest-hours"
              type="text"
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              className="mt-1 w-full rounded-xl border border-cb-grey px-3.5 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="rest-img"
            className="block text-xs font-semibold text-cb-navy"
          >
            Banner Image URL
          </label>
          <input
            id="rest-img"
            type="text"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className="mt-1 w-full rounded-xl border border-cb-grey px-3.5 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
          />
        </div>

        <div className="grid gap-3 rounded-xl bg-cb-warm-white p-3.5 text-xs sm:grid-cols-2">
          <div>
            <span className="font-semibold text-cb-navy/70">
              Restaurant ID (Protected):
            </span>
            <p className="mt-0.5 font-mono text-cb-navy">
              {activeRestaurant.id}
            </p>
          </div>
          <div>
            <span className="font-semibold text-cb-navy/70">
              Approval / Active Status (Admin-controlled):
            </span>
            <p className="mt-0.5 font-semibold text-cb-teal">
              {activeRestaurant.is_active ? "Active" : "Inactive"}
            </p>
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        ) : null}

        {successMsg ? (
          <div
            role="status"
            className="rounded-xl border border-cb-teal bg-cb-teal/10 p-3 text-xs font-semibold text-cb-teal"
          >
            {successMsg}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={isSaving}
          className="rounded-xl bg-cb-orange px-5 py-2.5 text-sm font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-60"
        >
          {isSaving ? "Saving Changes..." : "Save Profile"}
        </button>
      </form>
    </div>
  );
}
