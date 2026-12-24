import crypto from "crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { prisma } from "./prisma";

export const CUSTOMER_COOKIE_NAME = "adega_customer_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

const TRACKING_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function getSessionSecret(): string {
  const configured =
    process.env.AUTH_SECRET ||
    process.env.ADMIN_PASSWORD ||
    process.env.MISTICPAY_WEBHOOK_SECRET ||
    "adega011-customer-session-fallback-key";
  return crypto
    .createHash("sha256")
    .update(`adega011-customer-v1:${configured}`)
    .digest("hex");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  if (!password || !stored || !stored.includes(":")) return false;
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createCustomerSessionToken(userId: string): string {
  const payload = {
    userId,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function verifyCustomerSessionToken(
  token: string | undefined
): { userId: string } | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, providedSig] = token.split(".");
  if (!encoded || !providedSig) return null;

  const expectedSig = signPayload(encoded);
  const bufA = Buffer.from(providedSig);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as { userId?: string; exp?: number };
    if (!parsed.userId || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return { userId: parsed.userId };
  } catch {
    return null;
  }
}

export interface SafeCustomerUser {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  cpf: string | null;
  cep: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  reference: string | null;
  createdAt: Date;
}

export const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  whatsapp: true,
  cpf: true,
  cep: true,
  street: true,
  number: true,
  complement: true,
  neighborhood: true,
  city: true,
  state: true,
  reference: true,
  createdAt: true,
} as const;

export async function getAuthenticatedCustomer(): Promise<SafeCustomerUser | null> {
  const store = await cookies();
  const token = store.get(CUSTOMER_COOKIE_NAME)?.value;
  const verified = verifyCustomerSessionToken(token);
  if (!verified) return null;

  const user = await prisma.user.findUnique({
    where: { id: verified.userId },
    select: SAFE_USER_SELECT,
  });

  return user ?? null;
}

export function setCustomerSessionCookie(
  response: NextResponse,
  request: Request,
  userId: string
) {
  const token = createCustomerSessionToken(userId);
  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.url.startsWith("https://") ||
    (process.env.NEXT_PUBLIC_APP_URL || "").startsWith("https://");

  response.cookies.set(CUSTOMER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearCustomerSessionCookie(response: NextResponse) {
  response.cookies.delete(CUSTOMER_COOKIE_NAME);
}

export function generatePublicId(): string {
  return crypto.randomBytes(12).toString("hex");
}

export async function getNextOrderSeq(): Promise<number> {
  const counter = await prisma.counter.upsert({
    where: { id: "orders" },
    update: { seq: { increment: 1 } },
    create: { id: "orders", seq: 1 },
  });
  return counter.seq;
}

export function generateTrackingCode(): string {
  const bytes = crypto.randomBytes(8);
  let chars = "";
  for (let i = 0; i < 8; i++) {
    chars += TRACKING_ALPHABET[bytes[i] % TRACKING_ALPHABET.length];
  }
  return `ADG-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

export function resolveTrackingCode(order: {
  orderSeq: number;
  trackingCode?: string | null;
}): string {
  return order.trackingCode || `ADG-${1000 + order.orderSeq}`;
}
