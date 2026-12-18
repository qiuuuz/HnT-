import { NextResponse } from "next/server";
import { getDeviceEmail, getSessionPartner } from "@/lib/auth";
import { getAccountsStore } from "@/lib/account-store";
import { getOtherPartnerKey, getPartnerProfile } from "@/lib/env";
import type { MutualDeleteAction } from "@/lib/mutual-delete";
import { sendPushToPartner } from "@/lib/push";
import { handlePhotoDeleteAction } from "@/lib/store";
import { publishRealtimeEvent } from "@/lib/supabase";

const VALID_ACTIONS: MutualDeleteAction[] = ["request", "cancel", "reject", "approve"];

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { id } = await context.params;
    const body = (await request.json()) as { action?: MutualDeleteAction };
    const action = body.action;
    if (!action || !VALID_ACTIONS.includes(action)) {
      return NextResponse.json({ error: "Aksi tidak valid." }, { status: 400 });
    }

    const deviceEmail = await getDeviceEmail();
    const acc = deviceEmail ? getAccountsStore().get(deviceEmail) : null;
    const isSolo = Boolean(acc && (!acc.pairId || !acc.partnerEmail));

    const result = await handlePhotoDeleteAction(id, partnerKey, action, { isSolo });
    const self = getPartnerProfile(partnerKey);
    const otherKey = getOtherPartnerKey(partnerKey);

    await publishRealtimeEvent("gallery_changed", { photoId: id, action });

    if (!isSolo) {
      if (action === "request") {
        await sendPushToPartner(otherKey, {
          title: `Permintaan hapus foto 🥺`,
          body: `${self.name} minta persetujuanmu untuk menghapus "${result.caption}".`,
          url: "/galeri",
          tag: `hnt-delete-photo-${id}`,
        });
      } else if (action === "reject") {
        await sendPushToPartner(otherKey, {
          title: `Foto tetap disimpan 🌸`,
          body: `${self.name} memilih untuk menyimpan "${result.caption}".`,
          url: "/galeri",
          tag: `hnt-keep-photo-${id}`,
        });
      }
    }

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memproses hapus foto." },
      { status: 400 }
    );
  }
}
