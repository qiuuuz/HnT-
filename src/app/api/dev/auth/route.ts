import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  createDevSessionToken,
  DEV_SESSION_COOKIE_NAME,
  extractClientIp,
  getDevCookieOptions,
  getDeveloperSession,
  hashClientIp,
  verifyDeveloperAccess,
} from "@/lib/auth";
import { recordAuditLog } from "@/lib/dev-store";
import {
  checkLoginLockout,
  clearLoginAttempts,
  recordLoginFailure,
} from "@/lib/store";

export async function GET() {
  const email = await getDeveloperSession();
  if (!email) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, email });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  try {
    const ipHash = hashClientIp(`dev:${extractClientIp(request)}`);
    const lockout = await checkLoginLockout(ipHash);
    if (lockout.locked) {
      const minutes = Math.max(1, Math.ceil(lockout.retryAfterSeconds / 60));
      return NextResponse.json(
        { error: `Terlalu banyak percobaan gagal. Tunggu ${minutes} menit.` },
        { status: 429 }
      );
    }

    const body = (await request.json()) as { email?: string; pin?: string };
    const email = (body.email || "").trim().toLowerCase();
    const pin = (body.pin || "").trim();

    if (!verifyDeveloperAccess(email, pin)) {
      await recordLoginFailure(ipHash);
      return NextResponse.json(
        { error: "Email atau PIN Developer tidak cocok." },
        { status: 401 }
      );
    }

    await clearLoginAttempts(ipHash);
    const token = createDevSessionToken(email);
    await recordAuditLog({
      actorEmail: email,
      eventType: "dev_login",
      summary: `Developer ${email} masuk ke Panel Developer`,
    });

    const response = NextResponse.json({ ok: true, email });
    response.cookies.set({ ...getDevCookieOptions(), value: token });
    return response;
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: DEV_SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
