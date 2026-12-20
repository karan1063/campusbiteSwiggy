import type { UserRole } from "@/types";

export interface DemoAccountRecord {
  userId: string;
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  label: string;
  description: string;
}

export const ROLE_HOME_PATH: Record<UserRole, string> = {
  student: "/student",
  restaurant: "/restaurant",
  admin: "/admin",
  delivery: "/delivery",
};

/**
 * Controlled demo accounts for prototype testing only.
 * Not for production authentication.
 */
export const DEMO_ACCOUNTS: readonly DemoAccountRecord[] = [
  {
    userId: "00000000-0000-4000-8000-000000000001",
    fullName: "Aarav Sharma (Demo Student)",
    email: "student@campusbite.demo",
    password: "CampusBite@Student1",
    role: "student",
    label: "Student A (Aarav)",
    description: "Browse restaurants, pre-order meals, and track campus pickup.",
  },
  {
    userId: "00000000-0000-4000-8000-000000000021",
    fullName: "Diya Patel (Demo Student B)",
    email: "student-b@campusbite.demo",
    password: "CampusBite@StudentB1",
    role: "student",
    label: "Student B (Diya)",
    description: "Demo Student B for group ordering & multi-student testing.",
  },
  {
    userId: "00000000-0000-4000-8000-000000000022",
    fullName: "Rohan Verma (Demo Student C)",
    email: "student-c@campusbite.demo",
    password: "CampusBite@StudentC1",
    role: "student",
    label: "Student C (Rohan)",
    description: "Demo Student C for group ordering & multi-student testing.",
  },
  {
    userId: "00000000-0000-4000-8000-000000000023",
    fullName: "Meera Nair (Demo Student D)",
    email: "student-d@campusbite.demo",
    password: "CampusBite@StudentD1",
    role: "student",
    label: "Student D (Meera)",
    description: "Demo Student D for group ordering & multi-student testing.",
  },
  {
    userId: "00000000-0000-4000-8000-000000000002",
    fullName: "Multi-Kitchen Demo Owner",
    email: "restaurant@campusbite.demo",
    password: "CampusBite@Kitchen1",
    role: "restaurant",
    label: "Multi-Kitchen Owner",
    description: "Manage multiple assigned demo kitchens, menus, and orders.",
  },
  {
    userId: "00000000-0000-4000-8000-000000000011",
    fullName: "Owner A - Spice Route (Demo)",
    email: "owner-spice@campusbite.demo",
    password: "CampusBite@OwnerA1",
    role: "restaurant",
    label: "Owner A: Spice Route",
    description: "Dedicated owner for [DEMO] Spice Route Dabba Kitchen.",
  },
  {
    userId: "00000000-0000-4000-8000-000000000012",
    fullName: "Owner B - Dakshin Tiffin (Demo)",
    email: "owner-dakshin@campusbite.demo",
    password: "CampusBite@OwnerB1",
    role: "restaurant",
    label: "Owner B: Dakshin Tiffin",
    description: "Dedicated owner for [DEMO] Dakshin Tiffin House.",
  },
  {
    userId: "00000000-0000-4000-8000-000000000013",
    fullName: "Owner C - Campus Pizza (Demo)",
    email: "owner-pizza@campusbite.demo",
    password: "CampusBite@OwnerC1",
    role: "restaurant",
    label: "Owner C: Campus Pizza",
    description: "Dedicated owner for [DEMO] Campus Pizza Corner.",
  },
  {
    userId: "00000000-0000-4000-8000-000000000014",
    fullName: "Unassigned Demo Owner (0 Kitchens)",
    email: "owner-unassigned@campusbite.demo",
    password: "CampusBite@Owner0",
    role: "restaurant",
    label: "Unassigned Owner (0)",
    description: "Tests empty setup state when no restaurant is assigned.",
  },
  {
    userId: "demo-admin-001",
    fullName: "Campus Hub Admin (Demo)",
    email: "admin@campusbite.demo",
    password: "CampusBite@Admin1",
    role: "admin",
    label: "Admin",
    description: "Oversee users, restaurants, pickup slots, and hub operations.",
  },
  {
    userId: "00000000-0000-4000-8000-000000000031",
    fullName: "Vikram Rao (Demo Delivery Partner)",
    email: "delivery@campusbite.demo",
    password: "CampusBite@Delivery1",
    role: "delivery",
    label: "Delivery Partner",
    description: "Pick up ready orders and complete OTP-verified campus deliveries.",
  },
  {
    userId: "00000000-0000-4000-8000-000000000032",
    fullName: "Suspended Partner (Demo)",
    email: "delivery-suspended@campusbite.demo",
    password: "CampusBite@Delivery0",
    role: "delivery",
    label: "Suspended Partner",
    description: "Tests suspended delivery partner restriction.",
  },
  {
    userId: "00000000-0000-4000-8000-000000000033",
    fullName: "Ananya Iyer (Demo Delivery Partner 2)",
    email: "delivery2@campusbite.demo",
    password: "CampusBite@Delivery2",
    role: "delivery",
    label: "Delivery Partner 2",
    description: "Approved active demo delivery partner #2.",
  },
  {
    userId: "00000000-0000-4000-8000-000000000034",
    fullName: "Kabir Mehta (Demo Delivery Partner 3)",
    email: "delivery3@campusbite.demo",
    password: "CampusBite@Delivery3",
    role: "delivery",
    label: "Delivery Partner 3",
    description: "Approved active demo delivery partner #3.",
  },
  {
    userId: "00000000-0000-4000-8000-000000000035",
    fullName: "Pending Partner (Demo)",
    email: "delivery-pending@campusbite.demo",
    password: "CampusBite@DeliveryP",
    role: "delivery",
    label: "Pending Partner",
    description: "Tests pending-approval delivery partner restriction.",
  },
];

export function authenticateDemoAccount(
  email: string,
  password: string,
  role: UserRole
): DemoAccountRecord | null {
  const normalizedEmail = email.trim().toLowerCase();
  const account = DEMO_ACCOUNTS.find(
    (entry) =>
      entry.email.toLowerCase() === normalizedEmail &&
      entry.password === password &&
      entry.role === role
  );
  return account ?? null;
}
