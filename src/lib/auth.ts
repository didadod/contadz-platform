import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { readDb } from "./db/store";
import type { SafeUser, UserRole } from "./types";

export const SESSION_COOKIE_NAME = "contadz_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

// Ephemeral fallback secret for local dev when AUTH_SECRET is not set.
// Production deployments MUST set AUTH_SECRET in environment variables.
let runtimeFallbackSecret: string | null = null;

function getJwtSecret(): Uint8Array {
  const envSecret = process.env.AUTH_SECRET;
  if (envSecret && envSecret.length >= 16) {
    return new TextEncoder().encode(envSecret);
  }
  if (!runtimeFallbackSecret) {
    runtimeFallbackSecret = crypto.randomBytes(32).toString("hex");
  }
  return new TextEncoder().encode(runtimeFallbackSecret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface SessionPayload {
  sub: string; // userId
  tenantId: string;
  role: UserRole;
  email: string;
}

export async function createSessionToken(
  payload: SessionPayload
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.sub !== "string" ||
      typeof payload.tenantId !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.email !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      tenantId: payload.tenantId,
      role: payload.role as UserRole,
      email: payload.email,
    };
  } catch {
    return null;
  }
}

export function attachSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SafeUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const db = await readDb();
  const user = db.users.find((u) => u.id === payload.sub && u.isActive);
  if (!user) return null;

  const tenant = db.tenants.find((t) => t.id === user.tenantId);
  if (!tenant) return null;

  const sub = db.subscriptions.find((s) => s.tenantId === tenant.id);

  return {
    id: user.id,
    tenantId: user.tenantId,
    tenantName: tenant.name,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role,
    locale: user.locale,
    planTier: sub?.tier ?? "BASIC",
    subscriptionStatus: sub?.status ?? "TRIALING",
    trialEndsAt: sub?.trialEndsAt ?? null,
  };
}

export async function requireAuth(): Promise<
  { user: SafeUser; error: null } | { user: null; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json(
        { error: "غير مصرح. يرجى تسجيل الدخول." },
        { status: 401 }
      ),
    };
  }
  return { user, error: null };
}

export async function requireAdmin(): Promise<
  { user: SafeUser; error: null } | { user: null; error: NextResponse }
> {
  const auth = await requireAuth();
  if (auth.error) return auth;
  if (auth.user.role !== "ADMIN") {
    return {
      user: null,
      error: NextResponse.json(
        { error: "صلاحيات مدير المنصة مطلوبة." },
        { status: 403 }
      ),
    };
  }
  return auth;
}
