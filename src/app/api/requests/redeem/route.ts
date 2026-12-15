import { NextResponse } from "next/server";
import { assertSameOrigin, getDeviceEmail } from "@/lib/auth";
import { redeemPairHash } from "@/lib/dev-store";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const MAX_BYTES = 8 * 1024 * 1024;

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  const partnerEmail = await getDeviceEmail();
  if (!partnerEmail) {
    return NextResponse.json(
      { error: "Silakan masuk ke akunmu terlebih dahulu sebelum redeem hash." },
      { status: 401 }
    );
  }

  try {
    const fd = await request.formData();
    const pairHash = String(fd.get("pairHash") || "").trim();
    const photoFile = fd.get("partnerPhoto");

    if (!(photoFile instanceof File)) {
      return NextResponse.json(
        { error: "Mohon unggah foto/maskot karaktermu." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_TYPES[photoFile.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Format gambar harus JPG, PNG, atau WebP." },
        { status: 400 }
      );
    }
    if (photoFile.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Ukuran file maksimal 8 MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await photoFile.arrayBuffer());
    await redeemPairHash({
      pairHash,
      partnerEmail,
      partnerPhoto: { buffer, contentType: photoFile.type, ext },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal me-redeem kode hash." },
      { status: 400 }
    );
  }
}
