export type UserRole = "student" | "restaurant" | "admin" | "delivery";

export interface NavItem {
  label: string;
  href: string;
  role?: UserRole | "all";
  badge?: string;
}
