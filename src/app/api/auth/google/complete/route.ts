import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  createDeviceToken,
  getDeviceCookieOptions,
  OAUTH_PENDING_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  verifyOAuthPendingToken,
} from "@/lib/auth";
import { getAccountsStore } from "@/lib/account-store";
import { maskEmailForPrivacy, recordAuditLog } from "@/lib/dev-store";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  const cookieStore = await cookies();
  const pending = verifyOAuthPendingToken(
    cookieStore.get(OAUTH_PENDING_COOKIE_NAME)?.value
  );
  if (!pending) {
    return NextResponse.json(
      { error: "Sesi Google OAuth sudah kedaluwarsa. Silakan klik Lanjutkan dengan Google lagi." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      gender?: "male" | "female";
    };
    const gender =
      body.gender === "male" || body.gender === "female" ? body.gender : null;
    if (!gender) {
      return NextResponse.json(
        { error: "Pilih gender (Laki-laki atau Perempuan) terlebih dahulu." },
        { status: 400 }
      );
    }

    const displayName = (body.name || pending.name || pending.email.split("@")[0])
      .trim()
      .slice(0, 60);

    const accounts = getAccountsStore();
    if (!accounts.has(pending.email)) {
      accounts.set(pending.email, {
        email: pending.email,
        name: displayName,
        gender,
        passwordHash: "",
        pinHash: null,
        provider: "google",
        pairId: null,
        partnerEmail: null,
        pendingPairHash: null,
        mascotChoice: null,
        mascotStatus: "none",
        selfMascotUrl: null,
        createdAt: new Date().toISOString(),
      });
    }

    await recordAuditLog({
      actorEmail: maskEmailForPrivacy(pending.email),
      eventType: "account_google_oauth_registered",
      summary: `Akun baru ${maskEmailForPrivacy(pending.email)} selesai mendaftar via Google OAuth`,
    });

    const response = NextResponse.json({
      ok: true,
      email: pending.email,
      redirectTo: "/buat-pin",
    });

    response.cookies.set({
      ...getDeviceCookieOptions(),
      value: createDeviceToken(pending.email),
    });
    response.cookies.set({
      name: OAUTH_PENDING_COOKIE_NAME,
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Gagal menyelesaikan pendaftaran Google." },
      { status: 400 }
    );
  }
}
