import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login", "/daftar", "/dev", "/lagu", "/manifest.webmanifest", "/sw.js"];

function looksLikeSignedToken(value: string | undefined): boolean {
  if (!value) return false;
  const parts = value.split(".");
  return parts.length === 2 && parts[0].length > 10 && parts[1].length > 20;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/mascot/") ||
    pathname.startsWith("/icons/") ||
    PUBLIC_PATHS.includes(pathname)
  ) {
    return NextResponse.next();
  }

  // Profile, PIN setup, & legacy onboarding require an authenticated account device cookie
  if (
    pathname === "/profil" ||
    pathname === "/buat-pin" ||
    pathname === "/onboarding"
  ) {
    const deviceCookie = request.cookies.get("hnt_google_device")?.value;
    if (!looksLikeSignedToken(deviceCookie)) {
      const daftarUrl = new URL("/daftar?tab=login", request.url);
      return NextResponse.redirect(daftarUrl);
    }
    return NextResponse.next();
  }

  // Protected couple pages (/, /catatan, /galeri) require an active PIN-unlocked session
  const sessionCookie = request.cookies.get("hnt_session")?.value;
  if (!looksLikeSignedToken(sessionCookie)) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
