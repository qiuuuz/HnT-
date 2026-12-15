import { NextResponse } from "next/server";
import { assertSameOrigin, getDeviceEmail } from "@/lib/auth";
import { updateAccountPassword } from "@/lib/account-store";
import { maskEmailForPrivacy, recordAuditLog } from "@/lib/dev-store";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  const email = await getDeviceEmail();
  if (!email) {
    return NextResponse.json({ error: "Belum masuk akun." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };

    const result = updateAccountPassword(
      email,
      body.currentPassword,
      body.newPassword || ""
    );

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await recordAuditLog({
      actorEmail: maskEmailForPrivacy(email),
      eventType: "password_updated",
      summary: `Akun ${maskEmailForPrivacy(email)} memperbarui password`,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Gagal mengubah password." },
      { status: 400 }
    );
  }
}
