import { NextResponse } from "next/server";
import { assertSameOrigin, getDeviceEmail } from "@/lib/auth";
import { submitAccessRequest } from "@/lib/dev-store";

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

  const requesterEmail = await getDeviceEmail();
  if (!requesterEmail) {
    return NextResponse.json(
      { error: "Silakan masuk ke akunmu terlebih dahulu." },
      { status: 401 }
    );
  }

  try {
    const fd = await request.formData();
    const refFile = fd.get("referencePhoto");
    const payFile = fd.get("paymentProof");

    if (!(refFile instanceof File) || !(payFile instanceof File)) {
      return NextResponse.json(
        { error: "Mohon unggah foto/maskot karaktermu dan bukti pembayaran." },
        { status: 400 }
      );
    }

    const refExt = ALLOWED_TYPES[refFile.type];
    const payExt = ALLOWED_TYPES[payFile.type];
    if (!refExt || !payExt) {
      return NextResponse.json(
        { error: "Format gambar harus JPG, PNG, atau WebP." },
        { status: 400 }
      );
    }
    if (refFile.size > MAX_BYTES || payFile.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Ukuran tiap file maksimal 8 MB." },
        { status: 400 }
      );
    }

    const [refBuf, payBuf] = await Promise.all([
      refFile.arrayBuffer().then((b) => Buffer.from(b)),
      payFile.arrayBuffer().then((b) => Buffer.from(b)),
    ]);

    const record = await submitAccessRequest({
      requesterEmail,
      referencePhoto: { buffer: refBuf, contentType: refFile.type, ext: refExt },
      paymentProof: { buffer: payBuf, contentType: payFile.type, ext: payExt },
    });

    return NextResponse.json(
      { ok: true, pairHash: record.pair_hash, request: record },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengirim pendaftaran." },
      { status: 400 }
    );
  }
}
