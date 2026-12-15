import { NextResponse } from "next/server";

// STRICT PRIVACY & USER-CONTROL POLICY:
// Developer is strictly read-only and CANNOT alter user gender/preset, reset user PINs, or suspend user accounts.
export async function PATCH() {
  return NextResponse.json(
    {
      error:
        "Akses ditolak: Developer bersifat read-only dan tidak dapat mengubah gender, PIN, atau pengaturan akun user.",
    },
    { status: 403 }
  );
}
