import { NextResponse } from "next/server";
import { getDeveloperSession } from "@/lib/auth";
import { reviewAccessRequest } from "@/lib/dev-store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const devEmail = await getDeveloperSession();
  if (!devEmail) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      action?: "approve" | "reject";
      devNote?: string;
    };
    if (body.action !== "approve" && body.action !== "reject") {
      return NextResponse.json({ error: "Aksi tidak valid." }, { status: 400 });
    }
    await reviewAccessRequest({
      requestId: id,
      action: body.action,
      devEmail,
      devNote: body.devNote,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memproses permintaan." },
      { status: 400 }
    );
  }
}
