export type CouponDiscountType = "percentage" | "flat" | "free_delivery";
export type CouponScope =
  | "platform"
  | "restaurant"
  | "first_order"
  | "subscription"
  | "group_order";
export type FundingSource = "platform" | "restaurant" | "shared";

export interface SmartOfferItem {
  id: string;
  code: string;
  title: string;
  description: string;
  discount_type: CouponDiscountType;
  discount_value: number;
  max_discount_cap: number | null;
  min_order_amount: number;
  campaign_scope: CouponScope;
  funding_source: FundingSource;
  restaurant_id: string | null;
  restaurant_name: string | null;
  expires_at: string | null;
  reason: string;
}

export interface LoyaltyAccountSummary {
  available_points: number;
  lifetime_earned: number;
  lifetime_redeemed: number;
  point_value_inr: number;
  max_redeem_percent: number;
  points_per_100_inr: number;
}

export interface LoyaltyTransactionItem {
  id: string;
  order_id: string | null;
  tx_type:
    | "earn"
    | "redeem"
    | "reverse_earn"
    | "refund_redeem"
    | "referral_bonus"
    | "expire";
  points: number;
  description: string;
  expires_at: string | null;
  created_at: string;
}

export interface ReferralHistoryItem {
  id: string;
  masked_referee: string;
  status: "pending" | "qualified" | "rewarded" | "rejected";
  referrer_points: number;
  created_at: string;
  rewarded_at: string | null;
}

export interface StudentLoyaltyAndReferrals {
  account: LoyaltyAccountSummary;
  referral_code: string;
  referral_rules: {
    referrer_points: number;
    referee_points: number;
    condition: string;
  };
  transactions: LoyaltyTransactionItem[];
  referrals: ReferralHistoryItem[];
  claimed_referral: {
    status: string;
    referral_code: string;
    referee_points: number;
    created_at: string;
    rewarded_at: string | null;
  } | null;
}

export interface CheckoutOfferPreview {
  original_subtotal: number;
  delivery_fee: number;
  original_total: number;
  coupon_code: string | null;
  coupon_valid: boolean;
  coupon_message: string | null;
  coupon_discount: number;
  coupon_funding_source: FundingSource | null;
  available_points: number;
  max_redeemable_points: number;
  applied_points: number;
  loyalty_discount: number;
  total_discount: number;
  platform_contribution: number;
  restaurant_contribution: number;
  final_payable_amount: number;
}
