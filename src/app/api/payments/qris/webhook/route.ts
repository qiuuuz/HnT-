import { NextResponse } from "next/server";
import {
  getAccountsStore,
  getQrisOrdersStore,
  verifyQrisWebhookSignature,
} from "@/lib/account-store";
import {
  maskEmailForPrivacy,
  recordAuditLog,
  submitAccessRequest,
} from "@/lib/dev-store";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature =
    request.headers.get("x-qris-signature") ||
    request.headers.get("x-callback-signature");

  if (!verifyQrisWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody) as {
      order_id?: string;
      status?: string;
    };
    const orderId = (payload.order_id || "").trim();
    const status = (payload.status || "").toUpperCase();

    const order = getQrisOrdersStore().get(orderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (status === "PAID" || status === "SETTLEMENT" || status === "SUCCESS") {
      if (order.status !== "PAID") {
        order.status = "PAID";
        order.paidAt = new Date().toISOString();
        order.paidByName = order.createdByName;

        await submitAccessRequest({
          requesterEmail: order.email,
          referencePhoto: {
            buffer: Buffer.from("qris-webhook-ref", "utf8"),
            contentType: "image/png",
            ext: "png",
          },
          paymentProof: {
            buffer: Buffer.from(`QRIS-WEBHOOK-PAID:${order.id}`, "utf8"),
            contentType: "image/png",
            ext: "png",
          },
        });

        for (const u of getAccountsStore().values()) {
          if (u.pairId === order.pairId) {
            u.mascotChoice = "commission";
            u.mascotStatus = "waiting_dev";
          }
        }

        await recordAuditLog({
          actorEmail: maskEmailForPrivacy(order.email),
          eventType: "qris_webhook_paid",
          summary: `Webhook QRIS ${order.id} terverifikasi LUNAS otomatis`,
        });
      }
    } else if (status === "EXPIRED" || status === "FAILED") {
      order.status = "EXPIRED";
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}
