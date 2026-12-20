import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ROLE_HOME_PATH } from "@/features/auth/demo-accounts";
import type { UserRole } from "@/types";
import type { DemoSession } from "@/types/auth";

export const DEMO_SESSION_COOKIE = "campusbite_demo_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

function getSigningSecret(): string {
  // Prototype signing secret for demo cookie integrity (not production auth).
  return (
    process.env.DEMO_AUTH_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    "campusbite-phase3-demo-prototype-hmac-key"
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): Uint8Array {
  const base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function signPayload(payloadB64: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(getSigningSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64));
  return toBase64Url(new Uint8Array(sig));
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

export async function createSignedSessionToken(
  session: Omit<DemoSession, "issuedAt" | "expiresAt">
): Promise<{ token: string; session: DemoSession }> {
  const now = Date.now();
  const fullSession: DemoSession = {
    ...session,
    issuedAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  const payloadBytes = new TextEncoder().encode(JSON.stringify(fullSession));
  const payloadB64 = toBase64Url(payloadBytes);
  const signature = await signPayload(payloadB64);
  return {
    token: `${payloadB64}.${signature}`,
    session: fullSession,
  };
}

export async function verifySignedSessionToken(
  token: string | undefined | null
): Promise<DemoSession | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  try {
    const expectedSig = await signPayload(payloadB64);
    if (!constantTimeEqual(providedSig, expectedSig)) {
      return null;
    }

    const decoded = new TextDecoder().decode(fromBase64Url(payloadB64));
    const parsed = JSON.parse(decoded) as DemoSession;

    if (
      !parsed ||
      typeof parsed.userId !== "string" ||
      typeof parsed.email !== "string" ||
      (parsed.role !== "student" &&
        parsed.role !== "restaurant" &&
        parsed.role !== "admin" &&
        parsed.role !== "delivery") ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt < Date.now()
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export async function getServerSession(): Promise<DemoSession | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
  return verifySignedSessionToken(raw);
}

/**
 * Server-side route guard for role-protected pages.
 * Redirects unauthenticated users to /login and unauthorized roles to their own dashboard.
 */
export async function requireRole(expectedRole: UserRole): Promise<DemoSession> {
  const session = await getServerSession();
  if (!session) {
    redirect(`/login?redirect=${encodeURIComponent(ROLE_HOME_PATH[expectedRole])}`);
  }
  if (session.role !== expectedRole) {
    redirect(`${ROLE_HOME_PATH[session.role]}?access=denied`);
  }
  return session;
}
