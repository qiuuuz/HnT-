import { NextResponse } from "next/server";
import { getSessionPartner } from "@/lib/auth";
import { getOtherPartnerKey, getPartnerProfile } from "@/lib/env";
import { sendPushToPartner } from "@/lib/push";
import { createNote, listNotes } from "@/lib/store";
import { publishRealtimeEvent } from "@/lib/supabase";
import { awardActivityCoins } from "@/lib/wardrobe-store";
import type { MascotExpression, NoteColorVariant } from "@/types";

const VALID_COLORS: NoteColorVariant[] = ["lily", "cream", "sage", "blush"];

export async function GET() {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const notes = await listNotes();
    return NextResponse.json({ notes });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat catatan." },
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
      title?: string;
      content?: string;
      mood?: MascotExpression;
      color_variant?: NoteColorVariant;
    };

    const content = (body.content || "").trim();
    if (!content) {
      return NextResponse.json(
        { error: "Isi catatan tidak boleh kosong ya." },
        { status: 400 }
      );
    }

    const color = VALID_COLORS.includes(body.color_variant as NoteColorVariant)
      ? (body.color_variant as NoteColorVariant)
      : "cream";

    const note = await createNote({
      author_key: partnerKey,
      title: (body.title || "").trim().slice(0, 120),
      content: content.slice(0, 3000),
      mood: body.mood || "01-happy",
      color_variant: color,
    });

    const self = getPartnerProfile(partnerKey);
    await Promise.all([
      publishRealtimeEvent("notes_changed", { id: note.id }),
      awardActivityCoins(partnerKey, self.role, 15),
      sendPushToPartner(getOtherPartnerKey(partnerKey), {
        title: `Catatan baru dari ${self.name} 💌`,
        body: note.title ? `${note.title}: ${note.content.slice(0, 70)}` : note.content.slice(0, 90),
        url: "/catatan",
        tag: "hnt-note",
      }),
    ]);

    return NextResponse.json({ note }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan catatan." },
      { status: 500 }
    );
  }
}
