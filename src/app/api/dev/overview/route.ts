import { NextResponse } from "next/server";
import { getDeveloperSession } from "@/lib/auth";
import { getDeveloperOverview } from "@/lib/dev-store";

export async function GET() {
  const devEmail = await getDeveloperSession();
  if (!devEmail) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const data = await getDeveloperOverview();
    return NextResponse.json({ devEmail, ...data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat data panel." },
      { status: 500 }
    );
  }
}
