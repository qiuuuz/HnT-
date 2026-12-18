import { NextResponse } from "next/server";
import { getSessionPartner } from "@/lib/auth";
import { getOtherPartnerKey } from "@/lib/env";
import { listRecentPings } from "@/lib/store";
import type { PartnerKey } from "@/types";

const ONLINE_WINDOW_MS = 10_000; // 10 seconds heartbeat window

const globalForPresence = globalThis as unknown as {
  __hntPresenceMap?: Map<PartnerKey, number>;
};

function getPresenceMap(): Map<PartnerKey, number> {
  if (!globalForPresence.__hntPresenceMap) {
    globalForPresence.__hntPresenceMap = new Map();
  }
  return globalForPresence.__hntPresenceMap;
}

export async function POST() {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  const map = getPresenceMap();
  map.set(partnerKey, now);

  const otherKey = getOtherPartnerKey(partnerKey);
  const otherLastSeen = map.get(otherKey) || 0;
  const partnerOnline = now - otherLastSeen < ONLINE_WINDOW_MS;

  // Return latest recent ping from the OTHER partner so live animation plays immediately
  // even when running on Laragon MySQL without Supabase Realtime!
  let latestIncomingPing: {
    id: string;
    sender_key: PartnerKey;
    emoji: string;
    label: string;
    expression: string;
    created_at: string;
  } | null = null;

  try {
    const recent = await listRecentPings();
    const incoming = recent.find((p) => p.sender_key === otherKey);
    if (incoming) {
      const ageMs = now - new Date(incoming.created_at).getTime();
      if (ageMs >= -5_000 && ageMs < 20_000) {
        latestIncomingPing = {
          id: incoming.id,
          sender_key: incoming.sender_key,
          emoji: incoming.emoji,
          label: incoming.label,
          expression: incoming.expression,
          created_at: incoming.created_at,
        };
      }
    }
  } catch {
    // ignore transient DB errors
  }

  return NextResponse.json({
    ok: true,
    partnerOnline,
    latestIncomingPing,
  });
}

export async function DELETE() {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    return NextResponse.json({ ok: true });
  }
  getPresenceMap().delete(partnerKey);
  return NextResponse.json({ ok: true });
}
