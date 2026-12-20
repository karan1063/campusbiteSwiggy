import type { UserRole } from "./index";

export interface DemoSession {
  userId: string;
  fullName: string;
  email: string;
  role: UserRole;
  issuedAt: number;
  expiresAt: number;
}

export interface LoginRequestBody {
  email: string;
  password: string;
  role: UserRole;
}

export interface LoginResponseBody {
  user: DemoSession;
  redirectTo: string;
}
