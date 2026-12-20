"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { MenuItemRow, RestaurantRow } from "@/types/database";

const CART_STORAGE_KEY = "campusbite_student_cart_v1";

export interface CartItem {
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  category: string;
}

export interface CartState {
  restaurantId: string | null;
  restaurantName: string | null;
  items: CartItem[];
}

interface PendingConflict {
  restaurant: Pick<RestaurantRow, "id" | "name">;
  item: MenuItemRow;
}

interface CartContextValue {
  cart: CartState;
  totalItems: number;
  subtotal: number;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  pendingConflict: PendingConflict | null;
  dismissConflict: () => void;
  confirmReplaceCart: () => void;
  addItem: (
    restaurant: Pick<RestaurantRow, "id" | "name">,
    item: MenuItemRow
  ) => void;
  incrementItem: (menuItemId: string) => void;
  decrementItem: (menuItemId: string) => void;
  removeItem: (menuItemId: string) => void;
  clearCart: () => void;
  getItemQuantity: (menuItemId: string) => number;
}

const EMPTY_CART: CartState = {
  restaurantId: null,
  restaurantName: null,
  items: [],
};

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedSnapshot: CartState = EMPTY_CART;

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === CART_STORAGE_KEY) {
      cachedRaw = null;
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getSnapshot(): CartState {
  if (typeof window === "undefined") return EMPTY_CART;
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedSnapshot;
    }
    cachedRaw = raw;
    if (!raw) {
      cachedSnapshot = EMPTY_CART;
      return cachedSnapshot;
    }
    const parsed = JSON.parse(raw) as CartState;
    cachedSnapshot =
      parsed && Array.isArray(parsed.items) ? parsed : EMPTY_CART;
    return cachedSnapshot;
  } catch {
    return EMPTY_CART;
  }
}

function getServerSnapshot(): CartState {
  return EMPTY_CART;
}

function writeCart(nextCart: CartState) {
  const serialized = JSON.stringify(nextCart);
  cachedRaw = serialized;
  cachedSnapshot = nextCart;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota errors
    }
  }
  emitChange();
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const cart = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [pendingConflict, setPendingConflict] =
    useState<PendingConflict | null>(null);

  const addItem = useCallback(
    (restaurant: Pick<RestaurantRow, "id" | "name">, item: MenuItemRow) => {
      if (!item.is_available) return;

      const current = getSnapshot();
      if (
        current.restaurantId &&
        current.items.length > 0 &&
        current.restaurantId !== restaurant.id
      ) {
        setPendingConflict({ restaurant, item });
        return;
      }

      const existing = current.items.find((i) => i.menuItemId === item.id);
      const nextItems = existing
        ? current.items.map((i) =>
            i.menuItemId === item.id ? { ...i, quantity: i.quantity + 1 } : i
          )
        : [
            ...current.items,
            {
              menuItemId: item.id,
              name: item.name,
              unitPrice: Number(item.price),
              quantity: 1,
              category: item.category,
            },
          ];

      writeCart({
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        items: nextItems,
      });
    },
    []
  );

  const confirmReplaceCart = useCallback(() => {
    if (!pendingConflict) return;
    const { restaurant, item } = pendingConflict;
    writeCart({
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      items: [
        {
          menuItemId: item.id,
          name: item.name,
          unitPrice: Number(item.price),
          quantity: 1,
          category: item.category,
        },
      ],
    });
    setPendingConflict(null);
    setIsDrawerOpen(true);
  }, [pendingConflict]);

  const dismissConflict = useCallback(() => {
    setPendingConflict(null);
  }, []);

  const incrementItem = useCallback((menuItemId: string) => {
    const current = getSnapshot();
    writeCart({
      ...current,
      items: current.items.map((i) =>
        i.menuItemId === menuItemId ? { ...i, quantity: i.quantity + 1 } : i
      ),
    });
  }, []);

  const decrementItem = useCallback((menuItemId: string) => {
    const current = getSnapshot();
    const nextItems = current.items
      .map((i) =>
        i.menuItemId === menuItemId ? { ...i, quantity: i.quantity - 1 } : i
      )
      .filter((i) => i.quantity > 0);
    writeCart(nextItems.length === 0 ? EMPTY_CART : { ...current, items: nextItems });
  }, []);

  const removeItem = useCallback((menuItemId: string) => {
    const current = getSnapshot();
    const nextItems = current.items.filter((i) => i.menuItemId !== menuItemId);
    writeCart(nextItems.length === 0 ? EMPTY_CART : { ...current, items: nextItems });
  }, []);

  const clearCart = useCallback(() => {
    writeCart(EMPTY_CART);
  }, []);

  const getItemQuantity = useCallback(
    (menuItemId: string) =>
      cart.items.find((i) => i.menuItemId === menuItemId)?.quantity ?? 0,
    [cart.items]
  );

  const totalItems = useMemo(
    () => cart.items.reduce((sum, item) => sum + item.quantity, 0),
    [cart.items]
  );

  const subtotal = useMemo(
    () =>
      cart.items.reduce(
        (sum, item) => sum + item.unitPrice * item.quantity,
        0
      ),
    [cart.items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      totalItems,
      subtotal,
      isDrawerOpen,
      openDrawer: () => setIsDrawerOpen(true),
      closeDrawer: () => setIsDrawerOpen(false),
      pendingConflict,
      dismissConflict,
      confirmReplaceCart,
      addItem,
      incrementItem,
      decrementItem,
      removeItem,
      clearCart,
      getItemQuantity,
    }),
    [
      cart,
      totalItems,
      subtotal,
      isDrawerOpen,
      pendingConflict,
      dismissConflict,
      confirmReplaceCart,
      addItem,
      incrementItem,
      decrementItem,
      removeItem,
      clearCart,
      getItemQuantity,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider.");
  }
  return ctx;
}
