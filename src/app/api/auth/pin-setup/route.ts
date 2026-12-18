import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  createSessionToken,
  getDeviceEmail,
  getSessionCookieOptions,
} from "@/lib/auth";
import { setAccountPinHash } from "@/lib/account-store";
import { getApprovedUserByEmail, setUserOwnPin } from "@/lib/dev-store";
import { getPartnerProfile } from "@/lib/env";
import type { PartnerKey } from "@/types";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  const email = await getDeviceEmail();
  if (!email) {
    return NextResponse.json(
      { error: "Masuk dengan akun Google atau Email terlebih dahulu." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as { pin?: string; confirmPin?: string };
    const pin = (body.pin || "").trim();
    const confirmPin = (body.confirmPin || "").trim();

    if (!/^\d{6}$/.test(pin)) {
      return NextResponse.json(
        { error: "PIN wajib terdiri dari 6 digit angka." },
        { status: 400 }
      );
    }
    if (confirmPin !== pin) {
      return NextResponse.json(
        { error: "Konfirmasi PIN belum cocok. Ulangi PIN yang sama ya." },
        { status: 400 }
      );
    }

    let partnerSlot: PartnerKey = "partner_a";
    const approvedUser = await getApprovedUserByEmail(email);

    if (approvedUser) {
      await setUserOwnPin(email, pin);
      partnerSlot = approvedUser.partner_slot;
      // Keep local account store in sync too
      setAccountPinHash(email, pin);
    } else {
      const accRes = setAccountPinHash(email, pin);
      if (!accRes.ok) {
        return NextResponse.json({ error: accRes.error }, { status: 400 });
      }
      partnerSlot = accRes.account.gender === "female" ? "partner_b" : "partner_a";
    }

    const token = createSessionToken(partnerSlot, Date.now(), email);
    const profile = getPartnerProfile(partnerSlot);

    const response = NextResponse.json({
      ok: true,
      profile,
      redirectTo: "/",
    });
    response.cookies.set({ ...getSessionCookieOptions(), value: token });
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan PIN." },
      { status: 400 }
    );
  }
}
