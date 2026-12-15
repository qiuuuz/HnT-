import { NextResponse } from "next/server";
import { assertSameOrigin, getDeviceEmail, getSessionPartner } from "@/lib/auth";
import {
  getAccountsStore,
  getLatestOrderForPair,
  getOrCreateAccount,
  getStartDateForPair,
  setStartDateForPair,
  type UserGender,
} from "@/lib/account-store";
import { getApprovedUserByEmail } from "@/lib/dev-store";

export async function GET() {
  const email = await getDeviceEmail();
  if (!email) {
    return NextResponse.json({ error: "Belum masuk akun." }, { status: 401 });
  }

  const acc = getOrCreateAccount(email);
  const approvedUser = await getApprovedUserByEmail(email);
  const activeSession = await getSessionPartner();
  const partnerAcc = acc.partnerEmail
    ? getAccountsStore().get(acc.partnerEmail) || null
    : null;

  // Transparent shared couple QRIS order (visible identically to BOTH partners!)
  const latestOrder = getLatestOrderForPair(acc.pairId);

  return NextResponse.json({
    email: acc.email,
    name: approvedUser?.display_name || acc.name,
    gender: acc.gender,
    provider: acc.provider,
    hasPassword: Boolean(acc.passwordHash),
    approved: Boolean(approvedUser || (acc.pairId && acc.partnerEmail)),
    hasActiveSession: Boolean(activeSession),
    hasPin: Boolean(approvedUser?.has_pin || acc.pinHash),
    paired: Boolean(acc.pairId && acc.partnerEmail),
    pairId: acc.pairId,
    relationshipStartDate: getStartDateForPair(acc.pairId).slice(0, 10),
    partnerName: partnerAcc?.name || null,
    partnerGender: partnerAcc?.gender || null,
    pendingPairHash: acc.pendingPairHash,
    mascotChoice: acc.mascotChoice,
    mascotStatus:
      latestOrder?.status === "PAID"
        ? "waiting_dev"
        : approvedUser
          ? "ready"
          : acc.mascotStatus,
    selfMascotUrl: acc.selfMascotUrl,
    latestOrder,
  });
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  const email = await getDeviceEmail();
  if (!email) {
    return NextResponse.json({ error: "Belum masuk akun." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      gender?: UserGender;
      relationshipStartDate?: string;
      mascotChoice?: "self" | "commission";
      mascotStatus?: "none" | "waiting_payment" | "waiting_dev" | "ready";
      selfMascotUrl?: string;
    };
    const acc = getOrCreateAccount(email);

    if (typeof body.relationshipStartDate === "string") {
      if (!acc.pairId) {
        return NextResponse.json(
          { error: "Hubungkan dengan pasangan dulu untuk mengatur tanggal jadian." },
          { status: 400 }
        );
      }
      const dateRes = setStartDateForPair(acc.pairId, body.relationshipStartDate);
      if (!dateRes.ok) {
        return NextResponse.json({ error: dateRes.error }, { status: 400 });
      }
    }
    if (typeof body.name === "string" && body.name.trim().length > 0) {
      acc.name = body.name.trim().slice(0, 40);
    }
    if (body.gender !== undefined && body.gender !== acc.gender) {
      return NextResponse.json(
        {
          error:
            "Gender bersifat permanen sesuai saat pendaftaran dan tidak dapat diubah.",
        },
        { status: 403 }
      );
    }
    if (body.mascotChoice === "self" || body.mascotChoice === "commission") {
      if (!acc.pairId) {
        return NextResponse.json(
          { error: "Hubungkan akunmu dengan pasangan terlebih dahulu sebelum mengatur maskot." },
          { status: 403 }
        );
      }
      acc.mascotChoice = body.mascotChoice;
    }
    if (body.mascotStatus) {
      acc.mascotStatus = body.mascotStatus;
    }
    if (typeof body.selfMascotUrl === "string" && body.selfMascotUrl.startsWith("data:image/")) {
      acc.selfMascotUrl = body.selfMascotUrl;
    }

    return NextResponse.json({
      ok: true,
      name: acc.name,
      gender: acc.gender,
      mascotChoice: acc.mascotChoice,
      mascotStatus: acc.mascotStatus,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memperbarui profil." },
      { status: 400 }
    );
  }
}
