import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/types/database";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Placed",
  confirmed: "Confirmed",
  preparing: "Preparing",
  ready_for_pickup: "Ready for Pickup",
  picked_up: "Collected",
  cancelled: "Cancelled",
};

export const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  pending: "bg-cb-orange/15 text-cb-orange",
  confirmed: "bg-cb-navy/10 text-cb-navy",
  preparing: "bg-amber-100 text-amber-800",
  ready_for_pickup: "bg-cb-teal/15 text-cb-teal",
  picked_up: "bg-cb-teal text-cb-white",
  cancelled: "bg-red-100 text-red-700",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi_simulated: "UPI (Simulated - Demo)",
  cash_on_pickup: "Cash at Pickup (Simulated - Demo)",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "Pending (Pay at Pickup)",
  paid: "Paid (Demo)",
  failed: "Failed",
  refunded: "Refunded",
};
