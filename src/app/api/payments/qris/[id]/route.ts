import { NextResponse } from "next/server";
import { assertSameOrigin, getDeviceEmail } from "@/lib/auth";
import {
  getAccountsStore,
  getOrCreateAccount,
  getQrisOrdersStore,
  type QrisOrderRecord,
} from "@/lib/account-store";
import {
  maskEmailForPrivacy,
  recordAuditLog,
  submitAccessRequest,
} from "@/lib/dev-store";

async function finalizePaidOrder(
  order: QrisOrderRecord,
  payerName: string
): Promise<void> {
  if (order.status === "PAID") return;

  order.status = "PAID";
  order.paidAt = new Date().toISOString();
  order.paidByName = payerName;

  const refBuf = Buffer.from("qris-paid-ref", "utf8");
  const receiptBuf = Buffer.from(`QRIS-AUTO-PAID:${order.id}:${order.amount}`, "utf8");

  await submitAccessRequest({
    requesterEmail: order.email,
    referencePhoto: {
      buffer: refBuf,
      contentType: "image/png",
      ext: "png",
    },
    paymentProof: {
      buffer: receiptBuf,
      contentType: "image/png",
      ext: "png",
    },
  });

  // Update both partners in the couple transparently
  for (const u of getAccountsStore().values()) {
    if (u.pairId === order.pairId) {
      u.mascotChoice = "commission";
      u.mascotStatus = "waiting_dev";
    }
  }

  await recordAuditLog({
    actorEmail: maskEmailForPrivacy(order.email),
    eventType: "qris_payment_paid",
    summary: `Pembayaran QRIS ${order.id} lunas otomatis (Rp${order.amount.toLocaleString("id-ID")})`,
  });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const email = await getDeviceEmail();
  if (!email) {
    return NextResponse.json({ error: "Belum masuk akun." }, { status: 401 });
  }

  const acc = getOrCreateAccount(email);
  const { id } = await context.params;
  const order = getQrisOrdersStore().get(id);

  // Both partners in the exact same pairId can view the shared transparent invoice!
  if (!order || !acc.pairId || order.pairId !== acc.pairId) {
    return NextResponse.json({ error: "Tagihan QRIS tidak ditemukan." }, { status: 404 });
  }

  if (order.status === "PENDING" && Date.now() > new Date(order.expiresAt).getTime()) {
    order.status = "EXPIRED";
  }

  return NextResponse.json(order);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  const email = await getDeviceEmail();
  if (!email) {
    return NextResponse.json({ error: "Belum masuk akun." }, { status: 401 });
  }

  const acc = getOrCreateAccount(email);
  const { id } = await context.params;
  const order = getQrisOrdersStore().get(id);
  if (!order || !acc.pairId || order.pairId !== acc.pairId) {
    return NextResponse.json({ error: "Tagihan QRIS tidak ditemukan." }, { status: 404 });
  }

  if (order.mode !== "sandbox") {
    return NextResponse.json(
      { error: "Konfirmasi manual dinonaktifkan pada mode QRIS Live." },
      { status: 403 }
    );
  }

  await finalizePaidOrder(order, acc.name);

  return NextResponse.json({
    ok: true,
    order,
  });
}
