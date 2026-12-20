"use client";

import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { FoodImage } from "@/features/student/components/FoodImage";
import type { MenuItemRow, RestaurantRow } from "@/types/database";

interface RestaurantMenuManageClientProps {
  restaurants: RestaurantRow[];
  initialRestaurantId: string | null;
  initialItems: MenuItemRow[];
  initialError: string | null;
}

const DEFAULT_CATEGORIES = [
  "Main Course",
  "Thali",
  "Rice Bowl",
  "Tiffin",
  "Breakfast",
  "Snacks",
  "Pizza",
  "Burger",
  "Pasta",
  "Noodles",
  "Biryani",
  "Chaat",
  "Street Food",
  "Healthy Bowl",
  "Salad",
  "Wrap",
  "Sandwich",
  "Breads",
  "Combo",
  "Dessert",
  "Beverage",
];

type SortOption = "updated_desc" | "name_asc" | "price_asc" | "price_desc";
type AvailabilityFilter = "all" | "available" | "unavailable";

export function RestaurantMenuManageClient({
  restaurants,
  initialRestaurantId,
  initialItems,
  initialError,
}: RestaurantMenuManageClientProps) {
  const [selectedRestaurantId, setSelectedRestaurantId] = useState(
    initialRestaurantId ?? ""
  );
  const [items, setItems] = useState<MenuItemRow[]>(initialItems);
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("updated_desc");

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkConfirm, setBulkConfirm] = useState<{
    isAvailable: boolean;
  } | null>(null);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  // Add / Edit modal state
  const [modalMode, setModalMode] = useState<"add" | "edit" | null>(null);
  const [editingItem, setEditingItem] = useState<MenuItemRow | null>(null);
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formCategory, setFormCategory] = useState("Main Course");
  const [formCustomCategory, setFormCustomCategory] = useState("");
  const [formImageUrl, setFormImageUrl] = useState("");
  const [formAvailable, setFormAvailable] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyToggleId, setBusyToggleId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MenuItemRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  async function switchRestaurant(nextId: string) {
    setSelectedRestaurantId(nextId);
    setSelectedIds(new Set());
    setIsLoadingItems(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/restaurant/menu?restaurantId=${encodeURIComponent(nextId)}`,
        { cache: "no-store" }
      );
      const payload = (await res.json()) as {
        items?: MenuItemRow[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(payload.error ?? "Failed to load menu.");
      }
      setItems(payload.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load menu.");
    } finally {
      setIsLoadingItems(false);
    }
  }

  const existingCategories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const item of items) {
      set.add(item.category);
    }
    return Array.from(set).sort();
  }, [items]);

  const filterCategories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) set.add(item.category);
    return ["All", ...Array.from(set).sort()];
  }, [items]);

  const stats = useMemo(() => {
    let available = 0;
    let unavailable = 0;
    const catSet = new Set<string>();
    for (const item of items) {
      if (item.is_available) available++;
      else unavailable++;
      catSet.add(item.category);
    }
    return {
      total: items.length,
      available,
      unavailable,
      categories: catSet.size,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      const matchesName =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      const matchesCat =
        categoryFilter === "All" || item.category === categoryFilter;
      const matchesAvail =
        availabilityFilter === "all"
          ? true
          : availabilityFilter === "available"
          ? item.is_available
          : !item.is_available;
      return matchesName && matchesCat && matchesAvail;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name_asc") return a.name.localeCompare(b.name);
      if (sortBy === "price_asc") return Number(a.price) - Number(b.price);
      if (sortBy === "price_desc") return Number(b.price) - Number(a.price);
      const ta = new Date(a.updated_at ?? a.created_at).getTime();
      const tb = new Date(b.updated_at ?? b.created_at).getTime();
      return tb - ta;
    });
  }, [items, searchQuery, categoryFilter, availabilityFilter, sortBy]);

  function openAddModal() {
    setModalMode("add");
    setEditingItem(null);
    setFormName("");
    setFormDesc("");
    setFormPrice("");
    setFormCategory("Main Course");
    setFormCustomCategory("");
    setFormImageUrl("");
    setFormAvailable(true);
    setFormError(null);
  }

  function openEditModal(item: MenuItemRow) {
    setModalMode("edit");
    setEditingItem(item);
    setFormName(item.name);
    setFormDesc(item.description);
    setFormPrice(String(item.price));
    if (existingCategories.includes(item.category)) {
      setFormCategory(item.category);
      setFormCustomCategory("");
    } else {
      setFormCategory("__custom__");
      setFormCustomCategory(item.category);
    }
    setFormImageUrl(item.image_url ?? "");
    setFormAvailable(item.is_available);
    setFormError(null);
  }

  async function handleImageFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !selectedRestaurantId) return;

    setFormError(null);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setFormError("Only JPEG, PNG, and WebP images are supported.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError("Image file must be 5MB or smaller.");
      return;
    }

    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("restaurantId", selectedRestaurantId);

      const res = await fetch("/api/restaurant/menu/upload", {
        method: "POST",
        body: fd,
      });
      const payload = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !payload.url) {
        setFormError(payload.error ?? "Failed to upload image.");
        return;
      }
      setFormImageUrl(payload.url);
    } catch {
      setFormError("Network error while uploading image.");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSaveItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || isUploading) return;
    setFormError(null);

    const trimmedName = formName.trim();
    const numericPrice = Number(formPrice);
    const resolvedCategory =
      formCategory === "__custom__"
        ? formCustomCategory.trim()
        : formCategory.trim();

    if (!trimmedName) {
      setFormError("Food name cannot be empty.");
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setFormError("Price must be a valid positive amount.");
      return;
    }
    if (!resolvedCategory) {
      setFormError("Please select or enter a category.");
      return;
    }

    setIsSaving(true);
    try {
      if (modalMode === "add") {
        const res = await fetch("/api/restaurant/menu", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            restaurantId: selectedRestaurantId,
            name: trimmedName,
            description: formDesc.trim(),
            price: numericPrice,
            category: resolvedCategory,
            imageUrl: formImageUrl.trim() || null,
            isAvailable: formAvailable,
          }),
        });
        const payload = (await res.json()) as {
          item?: MenuItemRow;
          error?: string;
        };
        if (!res.ok || !payload.item) {
          setFormError(payload.error ?? "Unable to add food item.");
          return;
        }
        setItems((prev) => [payload.item!, ...prev]);
      } else if (modalMode === "edit" && editingItem) {
        const res = await fetch(`/api/restaurant/menu/${editingItem.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: trimmedName,
            description: formDesc.trim(),
            price: numericPrice,
            category: resolvedCategory,
            imageUrl: formImageUrl.trim() || null,
            isAvailable: formAvailable,
          }),
        });
        const payload = (await res.json()) as {
          item?: MenuItemRow;
          error?: string;
        };
        if (!res.ok || !payload.item) {
          setFormError(payload.error ?? "Unable to update food item.");
          return;
        }
        setItems((prev) =>
          prev.map((it) => (it.id === editingItem.id ? payload.item! : it))
        );
      }

      setModalMode(null);
      setEditingItem(null);
    } catch {
      setFormError("Network error while saving food item.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleQuickToggle(item: MenuItemRow) {
    if (busyToggleId) return;
    setBusyToggleId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/restaurant/menu/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: item.name,
          description: item.description,
          price: Number(item.price),
          category: item.category,
          imageUrl: item.image_url,
          isAvailable: !item.is_available,
        }),
      });
      const payload = (await res.json()) as {
        item?: MenuItemRow;
        error?: string;
      };
      if (!res.ok || !payload.item) {
        setError(payload.error ?? "Unable to toggle availability.");
        return;
      }
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? payload.item! : it))
      );
    } catch {
      setError("Network error while updating availability.");
    } finally {
      setBusyToggleId(null);
    }
  }

  async function handleConfirmBulkUpdate() {
    if (!bulkConfirm || selectedIds.size === 0 || isBulkUpdating) return;
    setIsBulkUpdating(true);
    setError(null);
    try {
      const ids = Array.from(selectedIds);
      const res = await fetch("/api/restaurant/menu/bulk-availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemIds: ids,
          isAvailable: bulkConfirm.isAvailable,
        }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(payload.error ?? "Bulk update failed.");
        return;
      }
      setItems((prev) =>
        prev.map((it) =>
          selectedIds.has(it.id)
            ? { ...it, is_available: bulkConfirm.isAvailable }
            : it
        )
      );
      setSelectedIds(new Set());
      setBulkConfirm(null);
    } catch {
      setError("Network error during bulk update.");
    } finally {
      setIsBulkUpdating(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/restaurant/menu/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const payload = (await res.json()) as {
        action?: "deleted" | "archived";
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error ?? "Unable to remove menu item.");
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== deleteTarget.id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deleteTarget.id);
        return next;
      });
      setDeleteTarget(null);
    } catch {
      setError("Network error while removing menu item.");
    } finally {
      setIsDeleting(false);
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function clearFilters() {
    setSearchQuery("");
    setCategoryFilter("All");
    setAvailabilityFilter("all");
    setSortBy("updated_desc");
  }

  if (restaurants.length === 0) {
    return (
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-8 text-center">
        <p className="text-base font-bold text-cb-navy">
          No restaurant assigned to this owner account
        </p>
        <p className="mt-1 text-xs text-cb-navy/65">
          {error ??
            "Run migrations 008, 009, and 010 in Supabase SQL Editor first."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-cb-navy">Menu Management</h1>
          <p className="text-xs text-cb-navy/65">
            Add dishes, update prices, upload images, and manage availability
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="rounded-xl bg-cb-orange px-4 py-2.5 text-xs font-semibold text-cb-white shadow-xs hover:bg-cb-orange/90"
        >
          + Add Food Item
        </button>
      </div>

      {restaurants.length > 1 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-cb-grey bg-cb-white p-4">
          <label
            htmlFor="owner-restaurant-select"
            className="text-xs font-semibold text-cb-navy"
          >
            Managing Restaurant:
          </label>
          <select
            id="owner-restaurant-select"
            value={selectedRestaurantId}
            onChange={(e) => void switchRestaurant(e.target.value)}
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

      {/* KPI Summary */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-4">
          <p className="text-xs font-medium text-cb-navy/65">
            Total Menu Items
          </p>
          <p className="mt-1 text-2xl font-bold text-cb-navy">{stats.total}</p>
        </div>
        <div className="rounded-2xl border border-cb-teal/40 bg-cb-teal/10 p-4">
          <p className="text-xs font-medium text-cb-teal">Available</p>
          <p className="mt-1 text-2xl font-bold text-cb-navy">
            {stats.available}
          </p>
        </div>
        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4">
          <p className="text-xs font-medium text-red-700">
            Sold Out / Unavailable
          </p>
          <p className="mt-1 text-2xl font-bold text-cb-navy">
            {stats.unavailable}
          </p>
        </div>
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-4">
          <p className="text-xs font-medium text-cb-navy/65">Categories</p>
          <p className="mt-1 text-2xl font-bold text-cb-navy">
            {stats.categories}
          </p>
        </div>
      </section>

      {/* Search, Filters & Sort */}
      <div className="space-y-3 rounded-2xl border border-cb-grey bg-cb-white p-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by food name..."
            aria-label="Search menu items"
            className="rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3.5 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange sm:col-span-2"
          />

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-2 text-xs font-medium text-cb-navy outline-none focus:border-cb-orange"
          >
            {filterCategories.map((c) => (
              <option key={c} value={c}>
                {c === "All" ? "All Categories" : c}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort menu items"
            className="rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-2 text-xs font-medium text-cb-navy outline-none focus:border-cb-orange"
          >
            <option value="updated_desc">Sort: Recently Updated</option>
            <option value="name_asc">Sort: Name (A&ndash;Z)</option>
            <option value="price_asc">Sort: Price (Low to High)</option>
            <option value="price_desc">Sort: Price (High to Low)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cb-grey/70 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {(["all", "available", "unavailable"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setAvailabilityFilter(status)}
                className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                  availabilityFilter === status
                    ? "bg-cb-navy text-cb-white"
                    : "border border-cb-grey bg-cb-warm-white/60 text-cb-navy/80 hover:border-cb-orange"
                }`}
              >
                {status === "unavailable" ? "Sold Out" : status}
              </button>
            ))}
            <span className="ml-2 text-xs font-semibold text-cb-navy/65">
              Showing {filteredItems.length} of {items.length} items
            </span>
          </div>

          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            Clear Filters
          </button>
        </div>
      </div>

      {/* Bulk Availability Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cb-grey bg-cb-warm-white p-3.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-cb-navy">
            {selectedIds.size} selected
          </span>
          <button
            type="button"
            onClick={() =>
              setSelectedIds(new Set(filteredItems.map((i) => i.id)))
            }
            className="rounded-lg border border-cb-grey bg-cb-white px-2.5 py-1 font-semibold text-cb-navy hover:border-cb-orange"
          >
            Select All Visible
          </button>
          {selectedIds.size > 0 ? (
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-cb-navy/70 hover:underline"
            >
              Clear Selection
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={selectedIds.size === 0}
            onClick={() => setBulkConfirm({ isAvailable: true })}
            className="rounded-xl bg-cb-teal px-3 py-1.5 text-xs font-semibold text-cb-white disabled:opacity-40"
          >
            Mark Available
          </button>
          <button
            type="button"
            disabled={selectedIds.size === 0}
            onClick={() => setBulkConfirm({ isAvailable: false })}
            className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
          >
            Mark Sold Out
          </button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700"
        >
          {error}
        </div>
      ) : null}

      {isLoadingItems ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-cb-grey bg-cb-white"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-10 text-center">
          <p className="text-sm font-bold text-cb-navy">
            No matching menu items found
          </p>
          <p className="mt-1 text-xs text-cb-navy/65">
            Try clearing your filters or add a new dish.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredItems.map((item) => {
            const isSelected = selectedIds.has(item.id);
            const isToggling = busyToggleId === item.id;
            return (
              <div
                key={item.id}
                className={`flex gap-3 rounded-2xl border bg-cb-white p-4 shadow-xs ${
                  isSelected ? "border-cb-orange" : "border-cb-grey"
                }`}
              >
                <div className="pt-1">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelect(item.id)}
                    aria-label={`Select ${item.name}`}
                    className="h-4 w-4 accent-cb-orange"
                  />
                </div>

                <FoodImage
                  src={item.image_url}
                  alt={item.name}
                  category={item.category}
                  className="h-20 w-20 shrink-0 rounded-xl border border-cb-grey"
                />

                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h2 className="text-sm font-bold text-cb-navy">
                        {item.name}
                      </h2>
                      <span className="text-sm font-bold text-cb-navy">
                        &#8377;{Number(item.price).toFixed(2)}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-cb-navy/60">
                      {item.category}
                      {item.updated_at
                        ? ` · Updated ${new Date(
                            item.updated_at
                          ).toLocaleDateString("en-IN")}`
                        : ""}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-cb-navy/70">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-cb-grey/60 pt-2.5">
                    <button
                      type="button"
                      disabled={isToggling}
                      onClick={() => void handleQuickToggle(item)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                        item.is_available
                          ? "bg-cb-teal/15 text-cb-teal hover:bg-cb-teal/25"
                          : "bg-red-100 text-red-700 hover:bg-red-200"
                      }`}
                    >
                      {isToggling
                        ? "Updating..."
                        : item.is_available
                        ? "Available (Click to Mark Sold Out)"
                        : "Sold Out (Click to Restore)"}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="rounded-lg border border-cb-grey px-2.5 py-1 text-xs font-semibold text-cb-navy hover:border-cb-orange"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalMode ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="menu-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-cb-navy/50 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-cb-grey pb-3">
              <h2
                id="menu-modal-title"
                className="text-lg font-bold text-cb-navy"
              >
                {modalMode === "add" ? "Add New Food Item" : "Edit Food Item"}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg border border-cb-grey px-2.5 py-1 text-xs font-semibold text-cb-navy"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="item-name"
                  className="block text-xs font-semibold text-cb-navy"
                >
                  Food Name *
                </label>
                <input
                  id="item-name"
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g., Paneer Tikka Masala"
                  className="mt-1 w-full rounded-xl border border-cb-grey px-3.5 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
                />
              </div>

              <div>
                <label
                  htmlFor="item-desc"
                  className="block text-xs font-semibold text-cb-navy"
                >
                  Description
                </label>
                <textarea
                  id="item-desc"
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Short dish description..."
                  className="mt-1 w-full rounded-xl border border-cb-grey px-3.5 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="item-price"
                    className="block text-xs font-semibold text-cb-navy"
                  >
                    Price (INR) *
                  </label>
                  <input
                    id="item-price"
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    placeholder="140"
                    className="mt-1 w-full rounded-xl border border-cb-grey px-3.5 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
                  />
                </div>

                <div>
                  <label
                    htmlFor="item-cat"
                    className="block text-xs font-semibold text-cb-navy"
                  >
                    Category
                  </label>
                  <select
                    id="item-cat"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-cb-grey px-3 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
                  >
                    {existingCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="__custom__">+ Custom Category...</option>
                  </select>
                </div>
              </div>

              {formCategory === "__custom__" ? (
                <div>
                  <label
                    htmlFor="item-custom-cat"
                    className="block text-xs font-semibold text-cb-navy"
                  >
                    Custom Category Name *
                  </label>
                  <input
                    id="item-custom-cat"
                    type="text"
                    required
                    value={formCustomCategory}
                    onChange={(e) => setFormCustomCategory(e.target.value)}
                    placeholder="e.g., Jain Specials"
                    className="mt-1 w-full rounded-xl border border-cb-grey px-3.5 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
                  />
                </div>
              ) : null}

              {/* Image Upload & Preview */}
              <div className="space-y-2 rounded-xl border border-cb-grey bg-cb-warm-white/60 p-3.5">
                <span className="block text-xs font-semibold text-cb-navy">
                  Food Image (Upload to Supabase Storage or paste URL)
                </span>
                <div className="flex items-center gap-3">
                  <FoodImage
                    src={formImageUrl}
                    alt={formName || "Preview"}
                    category={formCategory}
                    className="h-16 w-16 shrink-0 rounded-xl border border-cb-grey"
                  />
                  <div className="flex-1 space-y-2">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleImageFileChange(e)}
                      disabled={isUploading}
                      className="block w-full text-xs text-cb-navy file:mr-2 file:rounded-lg file:border-0 file:bg-cb-navy file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-cb-white"
                    />
                    <input
                      type="text"
                      value={formImageUrl}
                      onChange={(e) => setFormImageUrl(e.target.value)}
                      placeholder="/images/food/... or https://..."
                      className="w-full rounded-lg border border-cb-grey bg-cb-white px-2.5 py-1.5 text-xs text-cb-navy outline-none focus:border-cb-orange"
                    />
                  </div>
                </div>
                {isUploading ? (
                  <p className="text-xs font-medium text-cb-orange">
                    Uploading image to Supabase Storage...
                  </p>
                ) : null}
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-cb-navy">
                <input
                  type="checkbox"
                  checked={formAvailable}
                  onChange={(e) => setFormAvailable(e.target.checked)}
                  className="h-4 w-4 accent-cb-teal"
                />
                Item is Available for Student Ordering
              </label>

              {formError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
                >
                  {formError}
                </div>
              ) : null}

              <div className="flex justify-end gap-2 border-t border-cb-grey pt-4">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="rounded-xl border border-cb-grey px-4 py-2 text-xs font-semibold text-cb-navy"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving || isUploading}
                  className="rounded-xl bg-cb-orange px-5 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-60"
                >
                  {isSaving
                    ? "Saving..."
                    : modalMode === "add"
                    ? "Add Food Item"
                    : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Delete / Archive Confirmation Modal */}
      {deleteTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-item-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-cb-navy/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-2xl">
            <h3
              id="delete-item-title"
              className="text-lg font-bold text-cb-navy"
            >
              Remove &ldquo;{deleteTarget.name}&rdquo;?
            </h3>
            <p className="mt-2 text-xs text-cb-navy/75">
              Items with no past orders will be deleted. Items referenced by
              historical student orders will be safely archived so past order
              records remain intact.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="rounded-xl border border-cb-grey px-4 py-2 text-xs font-semibold text-cb-navy"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {isDeleting ? "Removing..." : "Confirm Remove"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Bulk Availability Confirmation Modal */}
      {bulkConfirm ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-cb-navy/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-2xl">
            <h3
              id="bulk-confirm-title"
              className="text-lg font-bold text-cb-navy"
            >
              Confirm Bulk Update
            </h3>
            <p className="mt-2 text-xs text-cb-navy/75">
              Mark{" "}
              <span className="font-bold text-cb-navy">
                {selectedIds.size}
              </span>{" "}
              selected menu item(s) as{" "}
              <span className="font-bold">
                {bulkConfirm.isAvailable ? "Available" : "Sold Out / Unavailable"}
              </span>
              ?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBulkConfirm(null)}
                disabled={isBulkUpdating}
                className="rounded-xl border border-cb-grey px-4 py-2 text-xs font-semibold text-cb-navy"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmBulkUpdate()}
                disabled={isBulkUpdating}
                className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white disabled:opacity-60"
              >
                {isBulkUpdating ? "Updating..." : "Confirm Update"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
