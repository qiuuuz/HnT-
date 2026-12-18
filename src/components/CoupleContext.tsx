"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getSupabaseBrowser } from "@/lib/supabase";
import {
  FloatingEmojiShower,
  type FloatingPingBurst,
} from "@/components/FloatingEmojiShower";
import type { EquippedOutfit } from "@/lib/wardrobe";
import type { MascotExpression, PartnerKey, PartnerProfile } from "@/types";

export interface LiveAvatarAppearance {
  avatarMode: "original" | "wardrobe";
  equipped: EquippedOutfit;
}

interface CoupleContextValue {
  profile: PartnerProfile;
  partnerOnline: boolean;
  pendingDeleteCount: number;
  myWardrobe: LiveAvatarAppearance | null;
  partnerWardrobe: LiveAvatarAppearance | null;
  wardrobeReady: boolean;
  isPingAnimating: boolean;
  refreshWardrobes: () => Promise<void>;
  updateMyWardrobeLocal: (
    equipped: EquippedOutfit,
    avatarMode: "original" | "wardrobe"
  ) => void;
  refreshPendingCount: () => Promise<void>;
  onNotesChanged: (cb: () => void) => () => void;
  onGalleryChanged: (cb: () => void) => () => void;
  onPingReceived: (cb: (payload: FloatingPingBurst) => void) => () => void;
  triggerLocalPingBurst: (burst: FloatingPingBurst) => void;
}

const CoupleContext = createContext<CoupleContextValue | null>(null);

export function CoupleProvider({
  profile,
  children,
}: {
  profile: PartnerProfile;
  children: ReactNode;
}) {
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [pendingDeleteCount, setPendingDeleteCount] = useState(0);
  const [burst, setBurst] = useState<FloatingPingBurst | null>(null);
  const wardrobeCacheKey = `hnt_wardrobe_v1:${profile.partnerKey}:${profile.role}`;
  const [myWardrobe, setMyWardrobe] = useState<LiveAvatarAppearance | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.sessionStorage.getItem(wardrobeCacheKey);
      if (raw) return JSON.parse(raw) as LiveAvatarAppearance;
    } catch {
      // ignore
    }
    return null;
  });
  const [partnerWardrobe, setPartnerWardrobe] =
    useState<LiveAvatarAppearance | null>(null);
  const [wardrobeReady, setWardrobeReady] = useState<boolean>(() => myWardrobe !== null);

  const notesListeners = useRef(new Set<() => void>());
  const galleryListeners = useRef(new Set<() => void>());
  const pingListeners = useRef(new Set<(payload: FloatingPingBurst) => void>());
  const seenPingIdsRef = useRef(new Set<string>());
  const mountedAtRef = useRef<number>(Date.now());

  const triggerLocalPingBurst = useCallback((nextBurst: FloatingPingBurst) => {
    setBurst(nextBurst);
    window.setTimeout(() => {
      setBurst((curr) => (curr?.id === nextBurst.id ? null : curr));
    }, 5200);
  }, []);

  const handleReplyBurst = useCallback(async (incoming: FloatingPingBurst) => {
    try {
      await fetch("/api/pings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emoji: incoming.emoji,
          label: incoming.label,
          expression: incoming.expression,
        }),
      });
    } catch {
      // ignore
    }
    window.setTimeout(() => {
      setBurst((curr) => (curr?.id === incoming.id ? null : curr));
    }, 1400);
  }, []);

  const refreshWardrobes = useCallback(async () => {
    try {
      const res = await fetch("/api/wardrobe", { cache: "no-store" });
      if (!res.ok) return;
      const d = (await res.json()) as {
        wardrobe?: {
          avatarMode?: "original" | "wardrobe";
          equipped?: EquippedOutfit;
        };
        partnerWardrobe?: {
          avatarMode?: "original" | "wardrobe";
          equipped?: EquippedOutfit;
        } | null;
      };
      if (d.wardrobe?.equipped) {
        const nextMy: LiveAvatarAppearance = {
          avatarMode: d.wardrobe.avatarMode || "original",
          equipped: d.wardrobe.equipped,
        };
        setMyWardrobe(nextMy);
        try {
          window.sessionStorage.setItem(wardrobeCacheKey, JSON.stringify(nextMy));
        } catch {
          // ignore
        }
      }
      if (d.partnerWardrobe?.equipped) {
        setPartnerWardrobe({
          avatarMode: d.partnerWardrobe.avatarMode || "original",
          equipped: d.partnerWardrobe.equipped,
        });
      }
    } catch {
      // ignore transient errors
    } finally {
      setWardrobeReady(true);
    }
  }, [wardrobeCacheKey]);

  const updateMyWardrobeLocal = useCallback(
    (equipped: EquippedOutfit, avatarMode: "original" | "wardrobe") => {
      const nextMy: LiveAvatarAppearance = { equipped, avatarMode };
      setMyWardrobe(nextMy);
      setWardrobeReady(true);
      try {
        window.sessionStorage.setItem(wardrobeCacheKey, JSON.stringify(nextMy));
      } catch {
        // ignore
      }
    },
    [wardrobeCacheKey]
  );

  const refreshPendingCount = useCallback(async () => {
    try {
      const res = await fetch("/api/gallery", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        folders: { delete_requested_by: string | null }[];
        photos: { delete_requested_by: string | null }[];
      };
      const incomingFolders = data.folders.filter(
        (f) => f.delete_requested_by && f.delete_requested_by !== profile.partnerKey
      ).length;
      const incomingPhotos = data.photos.filter(
        (p) => p.delete_requested_by && p.delete_requested_by !== profile.partnerKey
      ).length;
      setPendingDeleteCount(incomingFolders + incomingPhotos);
    } catch {
      // ignore transient errors
    }
  }, [profile.partnerKey]);

  useEffect(() => {
    refreshPendingCount();
    refreshWardrobes();
  }, [refreshPendingCount, refreshWardrobes]);

  // Local / MySQL Live Presence & Ping Heartbeat (works across browsers & LAN even without Supabase!)
  useEffect(() => {
    if (profile.isPaired === false) return;

    let cancelled = false;

    async function sendHeartbeat() {
      if (cancelled || document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/presence", {
          method: "POST",
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          partnerOnline?: boolean;
          latestIncomingPing?: {
            id: string;
            sender_key: PartnerKey;
            emoji: string;
            label: string;
            expression: MascotExpression;
            created_at: string;
          } | null;
        };

        if (typeof data.partnerOnline === "boolean") {
          setPartnerOnline(data.partnerOnline);
        }

        const p = data.latestIncomingPing;
        if (p && !seenPingIdsRef.current.has(p.id)) {
          seenPingIdsRef.current.add(p.id);
          const createdMs = new Date(p.created_at).getTime();
          // Only trigger live animation for pings sent AFTER this tab opened (or within last 6s)
          if (createdMs >= mountedAtRef.current - 6000) {
            const nextBurst: FloatingPingBurst = {
              id: p.id,
              senderRole: profile.partnerRole,
              senderName: profile.partnerName,
              receiverRole: profile.role,
              receiverName: profile.name,
              emoji: p.emoji || "🥺",
              label: p.label || "Kangen",
              expression: p.expression || "03-kangen",
            };
            if (document.visibilityState === "visible") {
              triggerLocalPingBurst(nextBurst);
            }
            pingListeners.current.forEach((cb) => cb(nextBurst));
          }
        }
      } catch {
        // ignore transient network errors
      }
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        sendHeartbeat();
        refreshWardrobes();
      } else {
        fetch("/api/presence", { method: "DELETE", keepalive: true }).catch(() => {});
      }
    }

    function handleUnload() {
      fetch("/api/presence", { method: "DELETE", keepalive: true }).catch(() => {});
    }

    sendHeartbeat();
    const hbTimer = window.setInterval(sendHeartbeat, 2000);
    const wardrobeTimer = window.setInterval(refreshWardrobes, 5000);

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("beforeunload", handleUnload);

    return () => {
      cancelled = true;
      window.clearInterval(hbTimer);
      window.clearInterval(wardrobeTimer);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("beforeunload", handleUnload);
    };
  }, [
    profile.isPaired,
    profile.name,
    profile.partnerName,
    profile.partnerRole,
    profile.role,
    refreshWardrobes,
    triggerLocalPingBurst,
  ]);

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;

    const channel = supabase.channel("couple-room", {
      config: { presence: { key: profile.partnerKey } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const otherKey =
          profile.partnerKey === "partner_a" ? "partner_b" : "partner_a";
        setPartnerOnline(Boolean(state[otherKey] && state[otherKey].length > 0));
      })
      .on("broadcast", { event: "notes_changed" }, () => {
        notesListeners.current.forEach((cb) => cb());
      })
      .on("broadcast", { event: "gallery_changed" }, () => {
        refreshPendingCount();
        galleryListeners.current.forEach((cb) => cb());
      })
      .on("broadcast", { event: "wardrobe_changed" }, () => {
        refreshWardrobes();
      })
      .on("broadcast", { event: "ping_received" }, ({ payload }) => {
        const p = payload as {
          id?: string;
          sender_key?: PartnerKey;
          emoji?: string;
          label?: string;
          sender_name?: string;
          expression?: MascotExpression;
        };

        const burstId = p.id || String(Date.now());
        if (seenPingIdsRef.current.has(burstId)) return;
        seenPingIdsRef.current.add(burstId);

        const sentByMe = p.sender_key === profile.partnerKey;
        const nextBurst: FloatingPingBurst = {
          id: burstId,
          senderRole: sentByMe ? profile.role : profile.partnerRole,
          senderName: p.sender_name || (sentByMe ? profile.name : profile.partnerName),
          receiverRole: sentByMe ? profile.partnerRole : profile.role,
          receiverName: sentByMe ? profile.partnerName : profile.name,
          emoji: p.emoji || "🥺",
          label: p.label || "Kangen",
          expression: p.expression || "03-kangen",
        };
        // Only auto-play live floor animation if partner currently has Web/PWA/APK open & visible!
        // If not open, Web Push Notification handles it without cluttering.
        if (!sentByMe && document.visibilityState === "visible") {
          triggerLocalPingBurst(nextBurst);
        }
        pingListeners.current.forEach((cb) => cb(nextBurst));
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            partnerKey: profile.partnerKey,
            name: profile.name,
            online_at: new Date().toISOString(),
          });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile, refreshPendingCount, refreshWardrobes, triggerLocalPingBurst]);

  const onNotesChanged = useCallback((cb: () => void) => {
    notesListeners.current.add(cb);
    return () => {
      notesListeners.current.delete(cb);
    };
  }, []);

  const onGalleryChanged = useCallback((cb: () => void) => {
    galleryListeners.current.add(cb);
    return () => {
      galleryListeners.current.delete(cb);
    };
  }, []);

  const onPingReceived = useCallback(
    (cb: (payload: FloatingPingBurst) => void) => {
      pingListeners.current.add(cb);
      return () => {
        pingListeners.current.delete(cb);
      };
    },
    []
  );

  return (
    <CoupleContext.Provider
      value={{
        profile,
        partnerOnline,
        pendingDeleteCount,
        myWardrobe,
        partnerWardrobe,
        wardrobeReady,
        isPingAnimating: burst !== null,
        refreshWardrobes,
        updateMyWardrobeLocal,
        refreshPendingCount,
        onNotesChanged,
        onGalleryChanged,
        onPingReceived,
        triggerLocalPingBurst,
      }}
    >
      <FloatingEmojiShower
        burst={burst}
        senderAppearance={
          burst
            ? burst.senderRole === profile.role
              ? myWardrobe
              : partnerWardrobe
            : null
        }
        receiverAppearance={
          burst
            ? burst.receiverRole === profile.role
              ? myWardrobe
              : partnerWardrobe
            : null
        }
        onReply={
          burst && burst.senderRole !== profile.role
            ? handleReplyBurst
            : undefined
        }
        onDismiss={() => setBurst(null)}
      />
      {children}
    </CoupleContext.Provider>
  );
}

export function useCouple() {
  const ctx = useContext(CoupleContext);
  if (!ctx) throw new Error("useCouple must be used within CoupleProvider");
  return ctx;
}
