import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  createDeviceToken,
  extractClientIp,
  getDeviceCookieOptions,
  hashClientIp,
  hashUserPin,
  SESSION_COOKIE_NAME,
  verifyUserPinHash,
} from "@/lib/auth";
import { getAccountsStore } from "@/lib/account-store";
import {
  getApprovedUserByEmail,
  maskEmailForPrivacy,
  recordAuditLog,
} from "@/lib/dev-store";
import {
  checkLoginLockout,
  clearLoginAttempts,
  recordLoginFailure,
} from "@/lib/store";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  try {
    const ipHash = hashClientIp(`acc:${extractClientIp(request)}`);
    const lockout = await checkLoginLockout(ipHash);
    if (lockout.locked) {
      const minutes = Math.max(1, Math.ceil(lockout.retryAfterSeconds / 60));
      return NextResponse.json(
        { error: `Terlalu banyak percobaan. Tunggu ${minutes} menit lagi ya.` },
        { status: 429 }
      );
    }

    const body = (await request.json()) as {
      mode?: "register" | "login" | "google";
      email?: string;
      password?: string;
      name?: string;
      gender?: "male" | "female";
    };

    const mode = body.mode || "login";
    const email = (body.email || "").trim().toLowerCase();
    const password = (body.password || "").trim();
    const validGender =
      body.gender === "male" || body.gender === "female" ? body.gender : null;

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: "Masukkan alamat email yang valid (contoh: nama@gmail.com)." },
        { status: 400 }
      );
    }

    const accounts = getAccountsStore();

    if (mode === "google") {
      const existing = accounts.get(email);
      if (existing && existing.provider === "email") {
        return NextResponse.json(
          {
            error:
              "Email ini terdaftar menggunakan Email & Password. Silakan masuk dengan passwordmu.",
          },
          { status: 403 }
        );
      }
      if (!existing) {
        if (!validGender) {
          return NextResponse.json(
            { error: "Pilih satu gender (Laki-laki atau Perempuan) saat mendaftar." },
            { status: 400 }
          );
        }
        accounts.set(email, {
          email,
          name: body.name?.trim() || email.split("@")[0],
          gender: validGender,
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
        actorEmail: maskEmailForPrivacy(email),
        eventType: "account_google_signin",
        summary: `Akun ${maskEmailForPrivacy(email)} masuk dengan Google`,
      });
    } else if (mode === "register") {
      if (!validGender) {
        return NextResponse.json(
          { error: "Pilih satu gender (Laki-laki atau Perempuan) saat mendaftar." },
          { status: 400 }
        );
      }
      if (password.length < 8) {
        return NextResponse.json(
          { error: "Password minimal 8 karakter agar akunmu aman." },
          { status: 400 }
        );
      }
      if (accounts.has(email)) {
        return NextResponse.json(
          { error: "Email ini sudah terdaftar. Silakan masuk saja." },
          { status: 409 }
        );
      }
      accounts.set(email, {
        email,
        name: body.name?.trim() || email.split("@")[0],
        gender: validGender,
        passwordHash: hashUserPin(password),
        pinHash: null,
        provider: "email",
        pairId: null,
        partnerEmail: null,
        pendingPairHash: null,
        mascotChoice: null,
        mascotStatus: "none",
        selfMascotUrl: null,
        createdAt: new Date().toISOString(),
      });
      await recordAuditLog({
        actorEmail: maskEmailForPrivacy(email),
        eventType: "account_registered",
        summary: `Akun baru ${maskEmailForPrivacy(email)} mendaftar dengan Email & Password`,
      });
    } else {
      const existing = accounts.get(email);
      if (
        !existing ||
        !existing.passwordHash ||
        !verifyUserPinHash(password, existing.passwordHash)
      ) {
        await recordLoginFailure(ipHash);
        return NextResponse.json(
          { error: "Email atau password belum cocok." },
          { status: 401 }
        );
      }
    }

    await clearLoginAttempts(ipHash);

    // If user already has a PIN -> PIN unlock screen (/login).
    // If user has NOT created a PIN yet -> dedicated 2-step PIN creation (/buat-pin).
    const approvedUser = await getApprovedUserByEmail(email);
    const localAcc = accounts.get(email);
    const hasPin = Boolean(approvedUser?.has_pin || localAcc?.pinHash);
    const redirectTo = hasPin ? "/login" : "/buat-pin";

    const token = createDeviceToken(email);
    const response = NextResponse.json({
      ok: true,
      email,
      redirectTo,
    });
    response.cookies.set({ ...getDeviceCookieOptions(), value: token });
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
      { error: "Gagal memproses akun." },
      { status: 400 }
    );
  }
}
