import { NextResponse } from "next/server";
import { getSessionPartner } from "@/lib/auth";
import { getOtherPartnerKey, getPartnerProfile } from "@/lib/env";
import { sendPushToPartner } from "@/lib/push";
import { uploadPhoto } from "@/lib/store";
import { publishRealtimeEvent } from "@/lib/supabase";
import { awardActivityCoins } from "@/lib/wardrobe-store";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

export async function POST(request: Request) {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const folderIdRaw = formData.get("folderId");
    const captionRaw = formData.get("caption");
    const takenAtRaw = formData.get("takenAt");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Pilih foto terlebih dahulu ya." }, { status: 400 });
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Format foto harus JPG, PNG, WebP, atau GIF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Ukuran foto maksimal 8 MB ya." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const folderId =
      typeof folderIdRaw === "string" && folderIdRaw.trim() !== ""
        ? folderIdRaw.trim()
        : null;
    const caption = typeof captionRaw === "string" ? captionRaw.slice(0, 200) : "";
    const takenAt =
      typeof takenAtRaw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(takenAtRaw)
        ? takenAtRaw
        : null;

    const photo = await uploadPhoto({
      buffer,
      contentType: file.type,
      ext,
      folderId,
      caption,
      takenAt,
      uploadedBy: partnerKey,
    });

    const self = getPartnerProfile(partnerKey);
    await Promise.all([
      publishRealtimeEvent("gallery_changed", { photoId: photo.id }),
      awardActivityCoins(partnerKey, self.role, 20),
      sendPushToPartner(getOtherPartnerKey(partnerKey), {
        title: `Foto baru di Galeri 📸`,
        body: caption
          ? `${self.name} menambahkan foto: "${caption}"`
          : `${self.name} menambahkan foto kenangan baru!`,
        url: "/galeri",
        tag: "hnt-photo",
      }),
    ]);

    return NextResponse.json({ photo }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengunggah foto." },
      { status: 500 }
    );
  }
}
