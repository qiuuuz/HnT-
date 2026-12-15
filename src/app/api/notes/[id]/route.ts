import { NextResponse } from "next/server";
import { getSessionPartner } from "@/lib/auth";
import { deleteNote, updateNote } from "@/lib/store";
import { publishRealtimeEvent } from "@/lib/supabase";
import type { MascotExpression, NoteColorVariant } from "@/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      title?: string;
      content?: string;
      mood?: MascotExpression;
      color_variant?: NoteColorVariant;
      is_pinned?: boolean;
    };

    const note = await updateNote(id, partnerKey, body);
    await publishRealtimeEvent("notes_changed", { id });
    return NextResponse.json({ note });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui catatan." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { id } = await context.params;
    await deleteNote(id, partnerKey);
    await publishRealtimeEvent("notes_changed", { id });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menghapus catatan." },
      { status: 400 }
    );
  }
}
