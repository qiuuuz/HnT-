import { NextResponse } from "next/server";

// Developer panel is strictly read-only for user accounts (user manages their own mascot in /profil).
export async function POST() {
  return NextResponse.json(
    {
      error:
        "Akses ditolak: Pengaturan maskot dilakukan langsung oleh user melalui halaman Profil.",
    },
    { status: 403 }
  );
}
