import Link from "next/link";
import { requireRole } from "@/lib/auth/session";

export const instant = false;

const FAQS = [
  {
    q: "How does Campus Pickup Hub collection work?",
    a: "Place your order before your break, select an active pickup slot, and when your order reaches Ready for Pickup, open Pickup Pass or Order Details to show your QR code or 6-character CB pickup code at the counter.",
  },
  {
    q: "How does Campus Delivery OTP verification work?",
    a: "When you choose Campus Delivery at checkout, a delivery partner is assigned to your order. Your 6-digit Delivery OTP appears on your Order Details page—share it with the partner upon handover.",
  },
  {
    q: "When can I cancel an order?",
    a: "You can cancel an order while it is Pending or Confirmed (before the restaurant starts preparing). Any redeemed reward points, coupon usage, and slot capacity are automatically reconciled.",
  },
  {
    q: "How do CampusBite Reward Points work?",
    a: "You earn 5 points per ₹100 on completed orders (₹50+ minimum) and can redeem eligible points at checkout up to 25% of the post-coupon total.",
  },
];

export default async function StudentSupportPage() {
  await requireRole("student");

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/student"
          className="text-xs font-semibold text-cb-orange hover:underline"
        >
          &larr; Back to Home
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-cb-navy">
          Help &amp; Support
        </h1>
        <p className="text-xs text-cb-muted">
          Quick answers for campus pickup, delivery OTPs, subscriptions, and
          orders.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {FAQS.map((item) => (
          <div
            key={item.q}
            className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs"
          >
            <h2 className="text-sm font-bold text-cb-navy">{item.q}</h2>
            <p className="mt-2 text-xs leading-relaxed text-cb-muted">
              {item.a}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-cb-grey bg-cb-warm-white p-5">
        <Link
          href="/student/orders"
          className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-bold text-cb-white hover:bg-cb-orange-hover"
        >
          Check My Orders
        </Link>
        <Link
          href="/notifications"
          className="rounded-xl border border-cb-grey bg-cb-white px-4 py-2 text-xs font-semibold text-cb-navy hover:border-cb-orange"
        >
          View Notifications
        </Link>
      </div>
    </div>
  );
}
