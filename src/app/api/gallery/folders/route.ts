import { NextResponse } from "next/server";
import { getSessionPartner } from "@/lib/auth";
import { createFolder } from "@/lib/store";
import { publishRealtimeEvent } from "@/lib/supabase";

export async function POST(request: Request) {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as { name?: string };
    const folder = await createFolder((body.name || "").slice(0, 60), partnerKey);
    await publishRealtimeEvent("gallery_changed", { folderId: folder.id });
    return NextResponse.json({ folder }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membuat folder." },
      { status: 400 }
    );
  }
}
