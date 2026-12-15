import { NextResponse } from "next/server";
import { getSessionPartner } from "@/lib/auth";
import {
  deletePushSubscriptionByEndpoint,
  upsertPushSubscription,
} from "@/lib/store";

export async function POST(request: Request) {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      endpoint?: string;
      keys?: { p256dh?: string; auth?: string };
    };
    if (!body.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
      return NextResponse.json(
        { error: "Data langganan notifikasi tidak lengkap." },
        { status: 400 }
      );
    }

    await upsertPushSubscription({
      partner_key: partnerKey,
      endpoint: body.endpoint,
      p256dh: body.keys.p256dh,
      auth: body.keys.auth,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengaktifkan notifikasi." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as { endpoint?: string };
    if (body.endpoint) {
      await deletePushSubscriptionByEndpoint(body.endpoint);
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
