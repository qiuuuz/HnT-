import { NextResponse } from "next/server";
import { getSessionPartner } from "@/lib/auth";
import { listGallery } from "@/lib/store";

export async function GET() {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const data = await listGallery();
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat galeri." },
      { status: 500 }
    );
  }
}
