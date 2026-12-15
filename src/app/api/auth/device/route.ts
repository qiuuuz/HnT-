import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  DEVICE_COOKIE_NAME,
  getDeviceEmail,
  getSessionPartner,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { getAccountsStore } from "@/lib/account-store";
import { getApprovedUserByEmail } from "@/lib/dev-store";

export async function GET() {
  const email = await getDeviceEmail();
  const activePartner = await getSessionPartner();

  if (!email) {
    return NextResponse.json({
      authenticated: false,
      linked: false,
      approved: false,
      hasActiveSession: Boolean(activePartner),
    });
  }

  const user = await getApprovedUserByEmail(email);
  if (user) {
    return NextResponse.json({
      authenticated: true,
      linked: true,
      approved: true,
      hasActiveSession: Boolean(activePartner),
      email: user.email,
      displayName: user.display_name || user.email.split("@")[0],
      mascotPreset: user.mascot_preset,
      hasPin: user.has_pin,
    });
  }

  const localAcc = getAccountsStore().get(email) || null;
  const hasPin = Boolean(localAcc?.pinHash);

  return NextResponse.json({
    authenticated: true,
    linked: true,
    approved: true,
    hasActiveSession: Boolean(activePartner),
    email,
    displayName: localAcc?.name || email.split("@")[0],
    mascotPreset: localAcc?.gender === "female" ? "her" : "him",
    hasPin,
  });
}

export async function DELETE(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  const response = NextResponse.json({ ok: true });
  const expiredOpts = {
    value: "",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
  response.cookies.set({ name: DEVICE_COOKIE_NAME, ...expiredOpts });
  response.cookies.set({ name: SESSION_COOKIE_NAME, ...expiredOpts });
  return response;
}
