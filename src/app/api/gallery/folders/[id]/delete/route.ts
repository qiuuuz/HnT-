import { NextResponse } from "next/server";
import { getDeviceEmail, getSessionPartner } from "@/lib/auth";
import { getAccountsStore } from "@/lib/account-store";
import { getOtherPartnerKey, getPartnerProfile } from "@/lib/env";
import type { MutualDeleteAction } from "@/lib/mutual-delete";
import { sendPushToPartner } from "@/lib/push";
import { handleFolderDeleteAction } from "@/lib/store";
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

    const result = await handleFolderDeleteAction(id, partnerKey, action, { isSolo });
    const self = getPartnerProfile(partnerKey);
    const otherKey = getOtherPartnerKey(partnerKey);

    await publishRealtimeEvent("gallery_changed", { folderId: id, action });

    if (!isSolo) {
      if (action === "request") {
        await sendPushToPartner(otherKey, {
          title: `Permintaan hapus folder 🥺`,
          body: `${self.name} minta persetujuanmu untuk menghapus folder "${result.folderName}".`,
          url: "/galeri",
          tag: `hnt-delete-folder-${id}`,
        });
      } else if (action === "reject") {
        await sendPushToPartner(otherKey, {
          title: `Folder "${result.folderName}" tetap disimpan 🌸`,
          body: `${self.name} memilih untuk menyimpan folder ini.`,
          url: "/galeri",
          tag: `hnt-keep-folder-${id}`,
        });
      }
    }

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memproses hapus folder." },
      { status: 400 }
    );
  }
}
