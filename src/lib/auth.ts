import crypto from "crypto";
import { cookies } from "next/headers";
import { getAppConfig } from "@/lib/env";
import type { PartnerKey } from "@/types";

export const SESSION_COOKIE_NAME = "hnt_session";
export const DEVICE_COOKIE_NAME = "hnt_google_device";
export const DEV_SESSION_COOKIE_NAME = "hnt_dev_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours active unlock (re-asks PIN when reopened later)
const DEVICE_TTL_SECONDS = 60 * 60 * 24 * 90; // 90 days remembered Google device
const DEV_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export function createDeviceToken(email: string, nowMs = Date.now()): string {
  const cfg = getAppConfig();
  const payload = {
    email: email.trim().toLowerCase(),
    exp: Math.floor(nowMs / 1000) + DEVICE_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(payloadB64, cfg.sessionSecret);
  return `${payloadB64}.${sig}`;
}

export function verifyDeviceToken(
  token: string | undefined | null,
  nowMs = Date.now()
): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  const cfg = getAppConfig();
  if (!safeEqual(sig, signPayload(payloadB64, cfg.sessionSecret))) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { email?: string; exp?: number };
    if (!parsed.email || !parsed.email.includes("@")) return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(nowMs / 1000)) {
      return null;
    }
    return parsed.email;
  } catch {
    return null;
  }
}

export async function getDeviceEmail(): Promise<string | null> {
  const cookieStore = await cookies();
  return verifyDeviceToken(cookieStore.get(DEVICE_COOKIE_NAME)?.value);
}

export function getDeviceCookieOptions() {
  return {
    name: DEVICE_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DEVICE_TTL_SECONDS,
  };
}

/**
 * Hashes a user-chosen PIN with scrypt + random 16-byte salt.
 * Even the Developer cannot reverse or read a user's PIN!
 */
export function hashUserPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin.trim(), salt, 32).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyUserPinHash(pin: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !pin.trim()) return false;
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  const derivedHex = crypto.scryptSync(pin.trim(), salt, 32).toString("hex");
  return safeEqual(derivedHex, expectedHex);
}

export function isDeveloperEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const rawList =
    process.env.DEVELOPER_EMAILS || "fikryalhaqqi@gmail.com,dev@hnt.local";
  const allowlist = rawList
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowlist.includes(normalized);
}

export function verifyDeveloperAccess(email: string, devPin: string): boolean {
  if (!isDeveloperEmail(email)) return false;
  const expectedPin = process.env.DEVELOPER_PIN?.trim() || "999999";
  return safeEqual(devPin.trim(), expectedPin);
}

export function createDevSessionToken(email: string, nowMs = Date.now()): string {
  const cfg = getAppConfig();
  const payload = {
    dev: email.trim().toLowerCase(),
    exp: Math.floor(nowMs / 1000) + DEV_SESSION_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(payloadB64, cfg.sessionSecret);
  return `${payloadB64}.${sig}`;
}

export function verifyDevSessionToken(
  token: string | undefined | null,
  nowMs = Date.now()
): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  const cfg = getAppConfig();
  if (!safeEqual(sig, signPayload(payloadB64, cfg.sessionSecret))) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { dev?: string; exp?: number };
    if (!parsed.dev || !isDeveloperEmail(parsed.dev)) return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(nowMs / 1000)) {
      return null;
    }
    return parsed.dev;
  } catch {
    return null;
  }
}

export async function getDeveloperSession(): Promise<string | null> {
  const cookieStore = await cookies();
  return verifyDevSessionToken(cookieStore.get(DEV_SESSION_COOKIE_NAME)?.value);
}

export function getDevCookieOptions() {
  return {
    name: DEV_SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DEV_SESSION_TTL_SECONDS,
  };
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    // Still run timingSafeEqual against a dummy buffer of equal length
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyPin(pin: string): PartnerKey | null {
  const cleaned = pin.trim();
  if (!cleaned) return null;
  const cfg = getAppConfig();
  const matchA = safeEqual(cleaned, cfg.partnerA.pin);
  const matchB = safeEqual(cleaned, cfg.partnerB.pin);
  if (matchA) return "partner_a";
  if (matchB) return "partner_b";
  return null;
}

function signPayload(payloadB64: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");
}

export function assertSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // Same-origin / non-browser requests
  const host = request.headers.get("host");
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "local";
}

export function createSessionToken(
  partnerKey: PartnerKey,
  nowMs = Date.now(),
  boundEmail?: string
): string {
  const cfg = getAppConfig();
  const payload = {
    p: partnerKey,
    ...(boundEmail ? { e: boundEmail.trim().toLowerCase() } : {}),
    exp: Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(payloadB64, cfg.sessionSecret);
  return `${payloadB64}.${sig}`;
}

export function verifySessionDetails(
  token: string | undefined | null,
  nowMs = Date.now()
): { partnerKey: PartnerKey; email?: string } | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, sig] = parts;
  const cfg = getAppConfig();
  const expectedSig = signPayload(payloadB64, cfg.sessionSecret);

  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { p?: string; e?: string; exp?: number };

    if (parsed.p !== "partner_a" && parsed.p !== "partner_b") return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(nowMs / 1000)) {
      return null;
    }
    return {
      partnerKey: parsed.p,
      email: typeof parsed.e === "string" ? parsed.e : undefined,
    };
  } catch {
    return null;
  }
}

export function verifySessionToken(
  token: string | undefined | null,
  nowMs = Date.now()
): PartnerKey | null {
  return verifySessionDetails(token, nowMs)?.partnerKey ?? null;
}

export async function getSessionPartner(): Promise<PartnerKey | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const details = verifySessionDetails(token);
  if (!details) return null;

  // If session is bound to an email AND a device cookie exists, verify they match!
  const deviceEmail = verifyDeviceToken(cookieStore.get(DEVICE_COOKIE_NAME)?.value);
  if (details.email && deviceEmail && details.email !== deviceEmail) {
    return null;
  }
  return details.partnerKey;
}

export function hashClientIp(ip: string): string {
  const cfg = getAppConfig();
  return crypto
    .createHash("sha256")
    .update(`${cfg.sessionSecret}:${ip}`)
    .digest("hex");
}

export function getSessionCookieOptions() {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export const OAUTH_STATE_COOKIE_NAME = "hnt_oauth_state";
export const OAUTH_PENDING_COOKIE_NAME = "hnt_oauth_pending";
const OAUTH_PENDING_TTL_SECONDS = 60 * 15; // 15 minutes to finish permanent gender selection

export interface OAuthPendingProfile {
  email: string;
  name: string;
}

export function createOAuthPendingToken(
  profile: OAuthPendingProfile,
  nowMs = Date.now()
): string {
  const cfg = getAppConfig();
  const payload = {
    email: profile.email.trim().toLowerCase(),
    name: profile.name.trim().slice(0, 60),
    exp: Math.floor(nowMs / 1000) + OAUTH_PENDING_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(payloadB64, cfg.sessionSecret);
  return `${payloadB64}.${sig}`;
}

export function verifyOAuthPendingToken(
  token: string | undefined | null,
  nowMs = Date.now()
): OAuthPendingProfile | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  const cfg = getAppConfig();
  if (!safeEqual(sig, signPayload(payloadB64, cfg.sessionSecret))) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { email?: string; name?: string; exp?: number };
    if (!parsed.email || !parsed.email.includes("@")) return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(nowMs / 1000)) {
      return null;
    }
    return {
      email: parsed.email,
      name: parsed.name || parsed.email.split("@")[0],
    };
  } catch {
    return null;
  }
}

export function getOAuthPendingCookieOptions() {
  return {
    name: OAUTH_PENDING_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: OAUTH_PENDING_TTL_SECONDS,
  };
}
