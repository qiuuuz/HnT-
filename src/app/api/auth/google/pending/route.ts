import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  OAUTH_PENDING_COOKIE_NAME,
  verifyOAuthPendingToken,
} from "@/lib/auth";

export async function GET() {
  const cookieStore = await cookies();
  const pending = verifyOAuthPendingToken(
    cookieStore.get(OAUTH_PENDING_COOKIE_NAME)?.value
  );
  return NextResponse.json({ pending });
}
