import { NextResponse } from "next/server";
import { assertSameOrigin, getDeviceEmail, getSessionPartner } from "@/lib/auth";
import {
  getAccountsStore,
  getOrCreateAccount,
  getStartDateForPair,
} from "@/lib/account-store";
import { getApprovedUserByEmail } from "@/lib/dev-store";
import { calculateRelationshipDuration } from "@/lib/duration";
import { getPartnerProfile } from "@/lib/env";
import { publishRealtimeEvent } from "@/lib/supabase";
import { getWardrobeCatalog, type WardrobeSlot } from "@/lib/wardrobe";
import {
  claimDailyWardrobeCoins,
  equipWardrobeItem,
  getPartnerWardrobe,
  purchaseWardrobeItem,
  resetPartnerOutfitToDefault,
  setPartnerAvatarMode,
} from "@/lib/wardrobe-store";

interface ResolvedWardrobeIdentity {
  ownerId: string;
  role: "him" | "her";
  partnerOwnerId: string | null;
  partnerRole: "him" | "her";
  pairId: string | null;
  isOriginalCouple: boolean;
}

async function resolveCurrentIdentity(): Promise<ResolvedWardrobeIdentity | null> {
  const sessionPartner = await getSessionPartner();
  if (sessionPartner) {
    const profile = getPartnerProfile(sessionPartner);
    const sessionEmail = await getDeviceEmail();
    const sessionAcc = sessionEmail
      ? getAccountsStore().get(sessionEmail) || null
      : null;
    const isOriginalCouple =
      !sessionEmail ||
      sessionEmail === "fikryalhaqqi@gmail.com" ||
      sessionEmail === "taniaandarissyakilah@gmail.com";

    return {
      ownerId: isOriginalCouple ? sessionPartner : sessionEmail || sessionPartner,
      role: sessionAcc
        ? sessionAcc.gender === "female"
          ? "her"
          : "him"
        : profile.role,
      partnerOwnerId: isOriginalCouple
        ? sessionPartner === "partner_a"
          ? "partner_b"
          : "partner_a"
        : sessionAcc?.partnerEmail || null,
      partnerRole: profile.partnerRole,
      pairId: sessionAcc?.pairId || "pair-hnt-default",
      isOriginalCouple,
    };
  }

  const email = await getDeviceEmail();
  if (!email) return null;

  const approved = await getApprovedUserByEmail(email);
  if (approved) {
    const profile = getPartnerProfile(approved.partner_slot);
    return {
      ownerId: approved.partner_slot,
      role: profile.role,
      partnerOwnerId:
        approved.partner_slot === "partner_a" ? "partner_b" : "partner_a",
      partnerRole: profile.partnerRole,
      pairId: "pair-hnt-default",
      isOriginalCouple: true,
    };
  }

  const acc = getOrCreateAccount(email);
  const role: "him" | "her" = acc.gender === "female" ? "her" : "him";
  const partnerAcc = acc.partnerEmail
    ? getAccountsStore().get(acc.partnerEmail) || null
    : null;
  const partnerRole: "him" | "her" =
    partnerAcc?.gender === "female"
      ? "her"
      : partnerAcc?.gender === "male"
        ? "him"
        : role === "him"
          ? "her"
          : "him";

  return {
    ownerId: acc.email,
    role,
    partnerOwnerId: partnerAcc?.email || null,
    partnerRole,
    pairId: acc.pairId,
    isOriginalCouple: false,
  };
}

export async function GET() {
  const identity = await resolveCurrentIdentity();
  if (!identity) {
    return NextResponse.json({ error: "Belum masuk akun." }, { status: 401 });
  }

  const startDate = getStartDateForPair(identity.pairId);
  const duration = calculateRelationshipDuration(startDate);
  const mine = await getPartnerWardrobe(
    identity.ownerId,
    identity.role,
    identity.isOriginalCouple ? "original" : "wardrobe"
  );
  const partner = identity.partnerOwnerId
    ? await getPartnerWardrobe(
        identity.partnerOwnerId,
        identity.partnerRole,
        identity.isOriginalCouple ? "original" : "wardrobe"
      )
    : null;

  const today = new Date().toISOString().slice(0, 10);

  return NextResponse.json({
    role: identity.role,
    partnerRole: identity.partnerRole,
    isOriginalCouple: identity.isOriginalCouple,
    daysTogether: duration.totalDays,
    canClaimDaily: mine.lastDailyClaim !== today,
    wardrobe: mine,
    partnerWardrobe: partner,
    catalog: getWardrobeCatalog(),
  });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  const identity = await resolveCurrentIdentity();
  if (!identity) {
    return NextResponse.json({ error: "Belum masuk akun." }, { status: 401 });
  }

  const startDate = getStartDateForPair(identity.pairId);
  const duration = calculateRelationshipDuration(startDate);

  try {
    const body = (await request.json()) as {
      action?: "equip" | "buy" | "claim_daily" | "reset_preset" | "set_mode";
      slot?: WardrobeSlot;
      itemId?: string | null;
      mode?: "original" | "wardrobe";
    };

    if (body.action === "set_mode") {
      const nextMode =
        body.mode === "original" && identity.isOriginalCouple
          ? "original"
          : "wardrobe";
      const state = await setPartnerAvatarMode(
        identity.ownerId,
        identity.role,
        nextMode
      );
      await publishRealtimeEvent("wardrobe_changed", { ownerId: identity.ownerId });
      return NextResponse.json({ ok: true, wardrobe: state });
    }

    if (body.action === "claim_daily") {
      const res = await claimDailyWardrobeCoins(identity.ownerId, identity.role);
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      return NextResponse.json({
        ok: true,
        awarded: res.awarded,
        wardrobe: res.state,
        canClaimDaily: false,
      });
    }

    if (body.action === "reset_preset") {
      const state = await resetPartnerOutfitToDefault(
        identity.ownerId,
        identity.role
      );
      await publishRealtimeEvent("wardrobe_changed", { ownerId: identity.ownerId });
      return NextResponse.json({ ok: true, wardrobe: state });
    }

    if (body.action === "buy" && typeof body.itemId === "string") {
      const res = await purchaseWardrobeItem({
        ownerId: identity.ownerId,
        role: identity.role,
        itemId: body.itemId,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      await publishRealtimeEvent("wardrobe_changed", { ownerId: identity.ownerId });
      return NextResponse.json({ ok: true, wardrobe: res.state });
    }

    if (body.action === "equip" && body.slot) {
      const res = await equipWardrobeItem({
        ownerId: identity.ownerId,
        role: identity.role,
        slot: body.slot,
        itemId: body.itemId ?? null,
        daysTogether: duration.totalDays,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      await publishRealtimeEvent("wardrobe_changed", { ownerId: identity.ownerId });
      return NextResponse.json({ ok: true, wardrobe: res.state });
    }

    return NextResponse.json(
      { error: "Aksi wardrobe tidak dikenali." },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses perubahan wardrobe." },
      { status: 400 }
    );
  }
}
