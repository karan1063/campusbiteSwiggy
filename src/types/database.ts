export type DbUserRole = "student" | "restaurant" | "admin" | "delivery";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "ready_for_pickup"
  | "picked_up"
  | "cancelled";

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export type PaymentMethod = "upi_simulated" | "cash_on_pickup";

export type SubscriptionStatus = "active" | "paused" | "cancelled" | "expired";

export type SubscriptionMealStatus =
  | "scheduled"
  | "delivered"
  | "picked_up"
  | "skipped"
  | "cancelled";

export type GroupOrderStatus =
  | "open"
  | "closing"
  | "locked"
  | "submitted"
  | "preparing"
  | "ready_for_pickup"
  | "completed"
  | "cancelled";

export interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  role: DbUserRole;
  created_at: string;
}

export interface RestaurantRow {
  id: string;
  owner_id: string | null;
  name: string;
  description: string;
  address: string;
  cuisine?: string;
  contact_phone?: string;
  opening_hours?: string;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
}

export interface MenuItemRow {
  id: string;
  restaurant_id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  image_url: string | null;
  is_available: boolean;
  is_archived?: boolean;
  created_at: string;
  updated_at?: string;
}

export interface PickupSlotRow {
  id: string;
  pickup_date: string;
  start_time: string;
  end_time: string;
  capacity: number;
  current_bookings: number;
  is_active: boolean;
  created_at: string;
}

export interface OrderRow {
  id: string;
  student_id: string;
  restaurant_id: string;
  pickup_slot_id: string;
  total_amount: number;
  order_status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method?: PaymentMethod;
  pickup_code: string;
  created_at: string;
}

export interface StudentOrderSummary {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  pickup_slot_id: string;
  pickup_date: string;
  start_time: string;
  end_time: string;
  total_amount: number;
  order_status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  pickup_code: string;
  created_at: string;
  confirmed_at?: string | null;
  preparing_at?: string | null;
  ready_at?: string | null;
  picked_up_at?: string | null;
  cancelled_at?: string | null;
  cancellation_reason?: string | null;
  items?: StudentOrderDetailItem[];
}

export interface StudentOrderDetailItem {
  id: string;
  menu_item_id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface StudentOrderDetail extends StudentOrderSummary {
  student_id: string;
  items: StudentOrderDetailItem[];
}

export type MealType = "lunch" | "dinner" | "lunch_and_dinner";

export interface SubscriptionPlanRow {
  id: string;
  restaurant_id: string;
  restaurant_name?: string;
  restaurant_image?: string | null;
  restaurant_cuisine?: string;
  name: string;
  description: string;
  meal_type: MealType;
  duration_days: number;
  meals_per_week: number;
  meals_included: number;
  price: number;
  supported_options: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface StudentSubscriptionMeal {
  id: string;
  meal_date: string;
  meal_slot: "lunch" | "dinner";
  meal_status: SubscriptionMealStatus;
  skipped_at?: string | null;
  skip_reason?: string | null;
}

export interface StudentSubscriptionEvent {
  id: string;
  event_type: "created" | "meal_skipped" | "paused" | "resumed" | "cancelled";
  details: string;
  created_at: string;
}

export interface StudentSubscriptionFull {
  id: string;
  student_id: string;
  restaurant_id: string;
  restaurant_name: string;
  restaurant_image: string | null;
  plan_id: string;
  plan_name: string;
  meal_type: MealType;
  meals_per_week: number;
  price: number;
  start_date: string;
  end_date: string;
  status: SubscriptionStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  paused_at: string | null;
  pause_until: string | null;
  skip_cutoff_hours: number;
  pickup_slot_id: string;
  pickup_start_time: string | null;
  pickup_end_time: string | null;
  created_at: string;
  meals: StudentSubscriptionMeal[];
  events: StudentSubscriptionEvent[];
}
export interface RestaurantOrderItem extends StudentOrderSummary {
  student_id: string;
  student_name: string;
  items: StudentOrderDetailItem[];
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  menu_item_id: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  created_at: string;
}

export interface SubscriptionRow {
  id: string;
  student_id: string;
  plan_name: string;
  meals_per_week: number;
  price: number;
  start_date: string;
  end_date: string;
  status: SubscriptionStatus;
  created_at: string;
}

export interface SubscriptionMealRow {
  id: string;
  subscription_id: string;
  meal_date: string;
  meal_status: SubscriptionMealStatus;
  created_at: string;
}

export interface GroupOrderRow {
  id: string;
  created_by: string;
  restaurant_id: string;
  pickup_slot_id: string;
  status: GroupOrderStatus;
  created_at: string;
}

export interface PickupVerificationRow {
  id: string;
  order_id: string;
  verified_by: string;
  verified_at: string;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  order_id?: string | null;
  event_type?: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface CreateOrderItemInput {
  menu_item_id: string;
  quantity: number;
}

export interface CreateOrderResult {
  order_id: string;
  pickup_code: string;
  total_amount: number;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: Omit<ProfileRow, "created_at"> & { created_at?: string };
        Update: Partial<Omit<ProfileRow, "id" | "created_at">>;
      };
      restaurants: {
        Row: RestaurantRow;
        Insert: Omit<RestaurantRow, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<RestaurantRow, "id" | "created_at">>;
      };
      menu_items: {
        Row: MenuItemRow;
        Insert: Omit<MenuItemRow, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<MenuItemRow, "id" | "created_at">>;
      };
      pickup_slots: {
        Row: PickupSlotRow;
        Insert: Omit<PickupSlotRow, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<PickupSlotRow, "id" | "created_at">>;
      };
      orders: {
        Row: OrderRow;
        Insert: Omit<OrderRow, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<OrderRow, "id" | "created_at">>;
      };
      order_items: {
        Row: OrderItemRow;
        Insert: Omit<OrderItemRow, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<OrderItemRow, "id" | "created_at">>;
      };
      subscriptions: {
        Row: SubscriptionRow;
        Insert: Omit<SubscriptionRow, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<SubscriptionRow, "id" | "created_at">>;
      };
      subscription_meals: {
        Row: SubscriptionMealRow;
        Insert: Omit<SubscriptionMealRow, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<SubscriptionMealRow, "id" | "created_at">>;
      };
      group_orders: {
        Row: GroupOrderRow;
        Insert: Omit<GroupOrderRow, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<GroupOrderRow, "id" | "created_at">>;
      };
      pickup_verifications: {
        Row: PickupVerificationRow;
        Insert: Omit<PickupVerificationRow, "id" | "verified_at"> & {
          id?: string;
          verified_at?: string;
        };
        Update: Partial<Omit<PickupVerificationRow, "id" | "verified_at">>;
      };
      notifications: {
        Row: NotificationRow;
        Insert: Omit<NotificationRow, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<NotificationRow, "id" | "created_at">>;
      };
    };
    Functions: {
      get_my_role: {
        Args: Record<string, never>;
        Returns: string | null;
      };
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      create_order_with_items: {
        Args: {
          p_restaurant_id: string;
          p_pickup_slot_id: string;
          p_items: CreateOrderItemInput[];
        };
        Returns: CreateOrderResult[];
      };
      verify_order_pickup: {
        Args: {
          p_order_id: string;
        };
        Returns: PickupVerificationRow;
      };
    };
  };
}
