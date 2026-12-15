import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  createSessionToken,
  extractClientIp,
  getDeviceEmail,
  getSessionCookieOptions,
  hashClientIp,
  verifyUserPinHash,
} from "@/lib/auth";
import { getAccountsStore } from "@/lib/account-store";
import {
  getApprovedUserByEmail,
  maskEmailForPrivacy,
  recordAuditLog,
} from "@/lib/dev-store";
import { getPartnerProfile } from "@/lib/env";
import {
  checkLoginLockout,
  clearLoginAttempts,
  recordLoginFailure,
} from "@/lib/store";
import type { PartnerKey } from "@/types";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  try {
    const linkedEmail = await getDeviceEmail();
    if (!linkedEmail) {
      return NextResponse.json(
        {
          error:
            "Belum ada akun yang terhubung di perangkat ini. Masuk dengan Google atau Email terlebih dahulu.",
        },
        { status: 401 }
      );
    }

    const lockKey = hashClientIp(`pin:${linkedEmail}:${extractClientIp(request)}`);
    const lockout = await checkLoginLockout(lockKey);
    if (lockout.locked) {
      const minutes = Math.max(1, Math.ceil(lockout.retryAfterSeconds / 60));
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan salah. Tunggu sekitar ${minutes} menit lagi ya.`,
          locked: true,
        },
        { status: 429 }
      );
    }

    const body = (await request.json()) as { pin?: string };
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";
    if (!/^\d{4,6}$/.test(pin)) {
      return NextResponse.json(
        { error: "PIN harus berupa 4 sampai 6 digit angka." },
        { status: 400 }
      );
    }

    // STRICT ACCOUNT-BOUND VERIFICATION (checks ONLY this exact logged-in email!):
    const approvedUser = await getApprovedUserByEmail(linkedEmail);
    const localAcc = getAccountsStore().get(linkedEmail) || null;

    let storedPinHash: string | null = null;
    let partnerSlot: PartnerKey = "partner_a";
    let spaceId: string | null = null;

    if (approvedUser) {
      storedPinHash = approvedUser.pin_hash;
      partnerSlot = approvedUser.partner_slot;
      spaceId = approvedUser.space_id;
    } else if (localAcc) {
      // Supports BOTH Solo (jomblo) & Paired accounts — strictly bound to this exact email!
      storedPinHash = localAcc.pinHash;
      partnerSlot = localAcc.gender === "female" ? "partner_b" : "partner_a";
      spaceId = localAcc.pairId || `solo:${localAcc.email}`;
    } else {
      return NextResponse.json(
        { error: "Akun tidak ditemukan. Silakan masuk ulang di halaman Masuk." },
        { status: 403 }
      );
    }

    if (!storedPinHash) {
      return NextResponse.json(
        { error: "Kamu belum membuat PIN pribadi. Buat PIN dulu di Profil ya." },
        { status: 400 }
      );
    }

    const pinValid = verifyUserPinHash(pin, storedPinHash);
    if (!pinValid) {
      const failure = await recordLoginFailure(lockKey);
      return NextResponse.json(
        {
          error: failure.locked
            ? "PIN salah 5 kali. Istirahat 15 menit dulu ya~"
            : `PIN belum cocok untuk akun ini (sisa ${failure.remainingAttempts} percobaan).`,
          locked: failure.locked,
        },
        { status: 401 }
      );
    }

    await clearLoginAttempts(lockKey);
    const token = createSessionToken(partnerSlot, Date.now(), linkedEmail);
    const profile = getPartnerProfile(partnerSlot);

    await recordAuditLog({
      spaceId,
      actorEmail: maskEmailForPrivacy(linkedEmail),
      eventType: "user_pin_unlock",
      summary: `Akun ${maskEmailForPrivacy(linkedEmail)} membuka ruang dengan PIN`,
    });

    const response = NextResponse.json({ ok: true, profile });
    response.cookies.set({
      ...getSessionCookieOptions(),
      value: token,
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses login. Coba lagi sebentar ya." },
      { status: 400 }
    );
  }
}
