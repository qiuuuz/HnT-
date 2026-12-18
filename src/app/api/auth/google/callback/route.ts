import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  createDeviceToken,
  createOAuthPendingToken,
  getDeviceCookieOptions,
  getOAuthPendingCookieOptions,
  OAUTH_STATE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { getAccountsStore } from "@/lib/account-store";
import {
  getApprovedUserByEmail,
  maskEmailForPrivacy,
  recordAuditLog,
} from "@/lib/dev-store";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = process.env.NEXT_PUBLIC_APP_URL?.trim() || url.origin;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthErr = url.searchParams.get("error");

  const clearStateCookie = (res: NextResponse) => {
    res.cookies.set({
      name: OAUTH_STATE_COOKIE_NAME,
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return res;
  };

  if (oauthErr) {
    return clearStateCookie(
      NextResponse.redirect(
        new URL("/daftar?tab=login&oauth_error=cancelled", origin)
      )
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return clearStateCookie(
      NextResponse.redirect(
        new URL("/daftar?tab=login&oauth_error=not_configured", origin)
      )
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE_NAME)?.value;
  if (!code || !state || !expectedState || state !== expectedState) {
    return clearStateCookie(
      NextResponse.redirect(
        new URL("/daftar?tab=login&oauth_error=invalid_state", origin)
      )
    );
  }

  try {
    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return clearStateCookie(
        NextResponse.redirect(
          new URL("/daftar?tab=login&oauth_error=token_exchange", origin)
        )
      );
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return clearStateCookie(
        NextResponse.redirect(
          new URL("/daftar?tab=login&oauth_error=token_exchange", origin)
        )
      );
    }

    const userInfoRes = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    );
    if (!userInfoRes.ok) {
      return clearStateCookie(
        NextResponse.redirect(
          new URL("/daftar?tab=login&oauth_error=userinfo", origin)
        )
      );
    }

    const profile = (await userInfoRes.json()) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
      given_name?: string;
    };

    const email = (profile.email || "").trim().toLowerCase();
    if (!email || !profile.email_verified) {
      return clearStateCookie(
        NextResponse.redirect(
          new URL("/daftar?tab=login&oauth_error=unverified_email", origin)
        )
      );
    }

    const accounts = getAccountsStore();
    const existingLocal = accounts.get(email) || null;
    const approvedUser = await getApprovedUserByEmail(email);

    // Returning user -> issue signed device cookie and go straight to PIN Unlock (/login) or Create PIN (/buat-pin)
    if (existingLocal || approvedUser) {
      const hasPin = Boolean(approvedUser?.has_pin || existingLocal?.pinHash);
      const nextUrl = new URL(hasPin ? "/login" : "/buat-pin", origin);

      await recordAuditLog({
        actorEmail: maskEmailForPrivacy(email),
        eventType: "account_google_oauth_signin",
        summary: `Akun ${maskEmailForPrivacy(email)} masuk dengan Google OAuth`,
      });

      const res = clearStateCookie(NextResponse.redirect(nextUrl));
      res.cookies.set({
        ...getDeviceCookieOptions(),
        value: createDeviceToken(email),
      });
      res.cookies.set({
        name: SESSION_COOKIE_NAME,
        value: "",
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 0,
      });
      return res;
    }

    // First-time Google user -> ask them to choose & confirm their permanent gender on /daftar?oauth=1
    const displayName =
      profile.given_name?.trim() ||
      profile.name?.trim() ||
      email.split("@")[0];
    const pendingToken = createOAuthPendingToken({ email, name: displayName });

    const res = clearStateCookie(
      NextResponse.redirect(new URL("/daftar?oauth=1", origin))
    );
    res.cookies.set({
      ...getOAuthPendingCookieOptions(),
      value: pendingToken,
    });
    return res;
  } catch {
    return clearStateCookie(
      NextResponse.redirect(
        new URL("/daftar?tab=login&oauth_error=network", origin)
      )
    );
  }
}
