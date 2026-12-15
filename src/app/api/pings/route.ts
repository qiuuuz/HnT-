import { NextResponse } from "next/server";
import { getSessionPartner } from "@/lib/auth";
import { getOtherPartnerKey, getPartnerProfile } from "@/lib/env";
import { sendPushToPartner } from "@/lib/push";
import { createPing, listRecentPings } from "@/lib/store";
import { publishRealtimeEvent } from "@/lib/supabase";
import { awardActivityCoins } from "@/lib/wardrobe-store";
import { PING_PRESETS, type MascotExpression } from "@/types";

export async function GET() {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const pings = await listRecentPings();
    return NextResponse.json({ pings });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat riwayat ping." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      presetId?: string;
      emoji?: string;
      label?: string;
      message?: string;
      expression?: MascotExpression;
    };

    const preset = PING_PRESETS.find((p) => p.id === body.presetId);
    const emoji = (preset?.emoji || body.emoji || "🥺").slice(0, 8);
    const label = (preset?.label || body.label || "Kangen").slice(0, 40);
    const expression: MascotExpression =
      preset?.expression || body.expression || "03-kangen";
    const message = preset?.message || body.message || "kirim sinyal kangen buat kamu!";

    const ping = await createPing({
      sender_key: partnerKey,
      emoji,
      label,
      expression,
    });

    const self = getPartnerProfile(partnerKey);
    await Promise.all([
      awardActivityCoins(partnerKey, self.role, 5),
      publishRealtimeEvent("ping_received", {
        id: ping.id,
        sender_key: partnerKey,
        sender_name: self.name,
        emoji,
        label,
        expression,
      }),
      sendPushToPartner(getOtherPartnerKey(partnerKey), {
        title: `${emoji} ${label} dari ${self.name}`,
        body: `${self.name} ${message}`,
        url: "/",
        tag: `hnt-ping-${Date.now()}`,
      }),
    ]);

    return NextResponse.json({ ping }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengirim ping." },
      { status: 500 }
    );
  }
}
