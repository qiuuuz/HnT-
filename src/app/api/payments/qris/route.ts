import crypto from "crypto";
import { NextResponse } from "next/server";
import { assertSameOrigin, getDeviceEmail } from "@/lib/auth";
import {
  getLatestOrderForPair,
  getOrCreateAccount,
  getQrisOrdersStore,
  type QrisOrderRecord,
} from "@/lib/account-store";
import { maskEmailForPrivacy, recordAuditLog } from "@/lib/dev-store";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_BYTES = 8 * 1024 * 1024;
const DEFAULT_MASCOT_PRICE_IDR = Number(process.env.QRIS_MASCOT_PRICE_IDR || "25000");

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  const email = await getDeviceEmail();
  if (!email) {
    return NextResponse.json(
      { error: "Silakan masuk ke akunmu terlebih dahulu." },
      { status: 401 }
    );
  }

  const acc = getOrCreateAccount(email);
  // STRICT RULE: Must be paired with partner BEFORE requesting a commissioned mascot!
  if (!acc.pairId || !acc.partnerEmail) {
    return NextResponse.json(
      {
        error:
          "Kamu baru bisa mengajukan pembuatan maskot setelah terhubung dengan pasanganmu di tab Hubungkan Pasangan.",
      },
      { status: 403 }
    );
  }

  // Prevent duplicate active orders for the same couple
  const existingOrder = getLatestOrderForPair(acc.pairId);
  if (
    existingOrder &&
    (existingOrder.status === "PAID" ||
      (existingOrder.status === "PENDING" &&
        Date.now() < new Date(existingOrder.expiresAt).getTime()))
  ) {
    return NextResponse.json({
      ok: true,
      order: existingOrder,
    });
  }

  try {
    const fd = await request.formData();
    const refFile = fd.get("referencePhoto");
    if (!(refFile instanceof File)) {
      return NextResponse.json(
        { error: "Unggah foto referensi karaktermu terlebih dahulu." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_TYPES[refFile.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Format gambar harus JPG, PNG, atau WebP." },
        { status: 400 }
      );
    }
    if (refFile.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Ukuran foto maksimal 8 MB." },
        { status: 400 }
      );
    }

    const buf = Buffer.from(await refFile.arrayBuffer());
    const dataUrl = `data:${refFile.type};base64,${buf.toString("base64")}`;

    const orderId = `QRIS-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
    const serviceFee = Number.isFinite(DEFAULT_MASCOT_PRICE_IDR)
      ? DEFAULT_MASCOT_PRICE_IDR
      : 25000;
    const qrisAdminFee = 0;
    const total = serviceFee + qrisAdminFee;
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const qrisApiKey = process.env.QRIS_API_KEY?.trim();
    const qrisBaseUrl = process.env.QRIS_API_BASE_URL?.trim();
    const merchantId = process.env.QRIS_MERCHANT_ID?.trim();

    let qrString = `00020101021226300014ID.HNT.SANDBOX0215${orderId}5204581253033605405${total}5802ID5910HNT MASCOT6007JAKARTA6304ABCD`;
    let mode: "live" | "sandbox" = "sandbox";

    if (qrisApiKey && qrisBaseUrl) {
      const apiRes = await fetch(qrisBaseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${qrisApiKey}`,
          "X-API-Key": qrisApiKey,
        },
        body: JSON.stringify({
          order_id: orderId,
          merchant_id: merchantId || undefined,
          amount: total,
          description: "Pembuatan Maskot Pasangan HnT (Transparan untuk Berdua)",
          expires_in_seconds: 900,
        }),
      });

      if (!apiRes.ok) {
        return NextResponse.json(
          { error: "Gateway QRIS sedang bermasalah. Coba lagi sebentar ya." },
          { status: 502 }
        );
      }

      const gatewayData = (await apiRes.json()) as {
        qr_string?: string;
        qrString?: string;
        data?: { qr_string?: string };
      };
      qrString =
        gatewayData.qr_string ||
        gatewayData.qrString ||
        gatewayData.data?.qr_string ||
        qrString;
      mode = "live";
    }

    const order: QrisOrderRecord = {
      id: orderId,
      pairId: acc.pairId,
      email,
      createdByName: acc.name,
      paidByName: null,
      amount: total,
      breakdown: {
        serviceFee,
        qrisAdminFee,
        total,
        packageLabel: "Paket Maskot Pasangan (2 Karakter Pixel + 20 Ekspresi + Animasi)",
      },
      status: "PENDING",
      qrString,
      referencePhotoUrl: dataUrl,
      expiresAt,
      paidAt: null,
      createdAt: new Date().toISOString(),
      mode,
    };

    getQrisOrdersStore().set(orderId, order);
    acc.mascotChoice = "commission";
    acc.mascotStatus = "waiting_payment";

    await recordAuditLog({
      actorEmail: maskEmailForPrivacy(email),
      eventType: "qris_invoice_created",
      summary: `Tagihan QRIS ${orderId} (Rp${total.toLocaleString("id-ID")}) dibuat transparan untuk pasangan`,
    });

    return NextResponse.json({ ok: true, order }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Gagal membuat tagihan QRIS." },
      { status: 400 }
    );
  }
}
