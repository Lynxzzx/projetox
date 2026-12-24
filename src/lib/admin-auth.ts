import crypto from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "adega_admin_session";

function getAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || "").trim();
}

function deriveSessionToken(password: string): string {
  return crypto
    .createHmac("sha256", password)
    .update("adega011-admin-panel-session-v1")
    .digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyAdminPassword(inputPassword: string): boolean {
  const configured = getAdminPassword();
  if (!configured) return false;
  return safeEqual(inputPassword, configured);
}

export function createAdminSessionToken(): string {
  const configured = getAdminPassword();
  if (!configured) {
    throw new Error("ADMIN_PASSWORD não configurada no .env.");
  }
  return deriveSessionToken(configured);
}

export function verifyAdminSessionToken(token: string | undefined): boolean {
  const configured = getAdminPassword();
  if (!configured || !token) return false;
  return safeEqual(token, deriveSessionToken(configured));
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const cookie = store.get(ADMIN_COOKIE_NAME);
  return verifyAdminSessionToken(cookie?.value);
}
