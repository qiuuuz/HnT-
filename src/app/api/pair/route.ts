import { NextResponse } from "next/server";
import { assertSameOrigin, getDeviceEmail } from "@/lib/auth";
import { createUserPairHash, redeemUserPairHash } from "@/lib/account-store";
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
      action?: "create" | "redeem";
      pairHash?: string;
    };

    if (body.action === "redeem") {
      const result = redeemUserPairHash(email, body.pairHash || "");
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      await recordAuditLog({
        actorEmail: maskEmailForPrivacy(email),
        eventType: "couple_paired",
        summary: `Pasangan ${maskEmailForPrivacy(email)} terhubung 1-on-1 dengan kode hash`,
      });
      return NextResponse.json({
        ok: true,
        pairId: result.pairId,
        partnerName: result.partnerName,
      });
    }

    const result = createUserPairHash(email);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, pairHash: result.pairHash });
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses pairing pasangan." },
      { status: 400 }
    );
  }
}
