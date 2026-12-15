"use client";

import { useCallback, useEffect, useState } from "react";
import confetti from "canvas-confetti";
import { motion } from "motion/react";
import {
  Award,
  Check,
  Coins,
  Gift,
  Lock,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { LayeredAvatar } from "@/components/LayeredAvatar";
import {
  isItemUnlocked,
  OPTIONAL_SLOTS,
  type EquippedOutfit,
  type WardrobeCatalog,
  type WardrobeItem,
  type WardrobeSlot,
} from "@/lib/wardrobe";

interface WardrobeApiResponse {
  role: "him" | "her";
  partnerRole: "him" | "her";
  isOriginalCouple?: boolean;
  daysTogether: number;
  canClaimDaily: boolean;
  wardrobe: {
    avatarMode: "original" | "wardrobe";
    equipped: EquippedOutfit;
    ownedItems: string[];
    coins: number;
    lastDailyClaim: string | null;
  };
  catalog: WardrobeCatalog;
}

const SLOT_TABS: { id: WardrobeSlot | "milestones"; label: string }[] = [
  { id: "top", label: "Baju / Outer" },
  { id: "bottom", label: "Celana / Rok" },
  { id: "shoes", label: "Sepatu" },
  { id: "hair", label: "Rambut / Hijab" },
  { id: "glasses", label: "Kacamata" },
  { id: "head_acc", label: "Topi / Halo" },
  { id: "back_acc", label: "Sayap" },
  { id: "base", label: "Warna Kulit" },
  { id: "expression", label: "Ekspresi" },
  { id: "milestones", label: "Limited Milestone" },
];

interface WardrobeStudioProps {
  onOutfitUpdated?: (
    equipped: EquippedOutfit,
    avatarMode: "original" | "wardrobe"
  ) => void;
  onClose?: () => void;
  compactHeader?: boolean;
}

export function WardrobeStudio({
  onOutfitUpdated,
  onClose,
  compactHeader = false,
}: WardrobeStudioProps) {
  const [data, setData] = useState<WardrobeApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSlot, setActiveSlot] = useState<WardrobeSlot | "milestones">("top");
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadWardrobe = useCallback(async () => {
    try {
      const res = await fetch("/api/wardrobe", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as WardrobeApiResponse;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWardrobe();
  }, [loadWardrobe]);

  async function handleEquip(slot: WardrobeSlot, itemId: string | null) {
    if (!data || busyItemId) return;
    setBusyItemId(itemId || `clear-${slot}`);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/wardrobe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "equip", slot, itemId }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        wardrobe?: WardrobeApiResponse["wardrobe"];
        error?: string;
      };
      if (!res.ok || !json.ok || !json.wardrobe) {
        setError(json.error || "Gagal mengganti item.");
        return;
      }
      setData((prev) => (prev ? { ...prev, wardrobe: json.wardrobe! } : prev));
      onOutfitUpdated?.(json.wardrobe.equipped, json.wardrobe.avatarMode);
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleSetAvatarMode(mode: "original" | "wardrobe") {
    if (!data || busyItemId) return;
    setBusyItemId(`mode-${mode}`);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/wardrobe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_mode", mode }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        wardrobe?: WardrobeApiResponse["wardrobe"];
      };
      if (res.ok && json.ok && json.wardrobe) {
        setData((prev) =>
          prev ? { ...prev, wardrobe: json.wardrobe! } : prev
        );
        onOutfitUpdated?.(json.wardrobe.equipped, json.wardrobe.avatarMode);
        setNotice(
          mode === "original"
            ? "Beralih ke Avatar Utama (Original)."
            : "Beralih ke Custom Outfit Wardrobe."
        );
      }
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleBuy(item: WardrobeItem) {
    if (!data || busyItemId) return;
    setBusyItemId(item.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/wardrobe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "buy", itemId: item.id }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        wardrobe?: WardrobeApiResponse["wardrobe"];
        error?: string;
      };
      if (!res.ok || !json.ok || !json.wardrobe) {
        setError(json.error || "Gagal membeli item.");
        return;
      }
      setData((prev) => (prev ? { ...prev, wardrobe: json.wardrobe! } : prev));
      onOutfitUpdated?.(json.wardrobe.equipped, json.wardrobe.avatarMode);
      setNotice(`Berhasil membeli & memakai "${item.name}"!`);
      confetti({
        particleCount: 36,
        spread: 60,
        origin: { y: 0.65 },
        colors: ["#F3C6D3", "#111111", "#D9A441", "#8FA893"],
      });
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleClaimDaily() {
    if (!data || busyItemId) return;
    setBusyItemId("daily");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/wardrobe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "claim_daily" }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        awarded?: number;
        wardrobe?: WardrobeApiResponse["wardrobe"];
        error?: string;
      };
      if (!res.ok || !json.ok || !json.wardrobe) {
        setError(json.error || "Gagal mengklaim koin harian.");
        return;
      }
      setData((prev) =>
        prev
          ? { ...prev, wardrobe: json.wardrobe!, canClaimDaily: false }
          : prev
      );
      setNotice(`+${json.awarded ?? 30} koin harian ditambahkan ke saldomu!`);
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleReset() {
    if (!data || busyItemId) return;
    setBusyItemId("reset");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/wardrobe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_preset" }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        wardrobe?: WardrobeApiResponse["wardrobe"];
      };
      if (res.ok && json.ok && json.wardrobe) {
        setData((prev) =>
          prev ? { ...prev, wardrobe: json.wardrobe! } : prev
        );
        onOutfitUpdated?.(json.wardrobe.equipped, json.wardrobe.avatarMode);
        setNotice("Outfit dikembalikan ke preset bawaan.");
      }
    } finally {
      setBusyItemId(null);
    }
  }

  if (loading) {
    return (
      <div className="clay-surface p-10 text-center text-xs font-medium text-[#6e6a64]">
        Memuat lemari avatar & milestone shop...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="clay-surface p-8 text-center text-xs text-[#6e6a64]">
        Masuk dengan akun pasangan untuk mengakses Avatar Wardrobe.
      </div>
    );
  }

  const { wardrobe, catalog, daysTogether, role, canClaimDaily, isOriginalCouple } =
    data;

  // Strictly filter items to match the user's own gender (+ unisex items)
  const visibleItems = catalog.items.filter((item) => {
    const genderMatches = item.gender === "unisex" || item.gender === role;
    if (!genderMatches) return false;
    if (activeSlot === "milestones") {
      return item.unlockType === "milestone";
    }
    return item.slot === activeSlot;
  });

  const isOptionalSlot =
    activeSlot !== "milestones" && OPTIONAL_SLOTS.includes(activeSlot);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            className={`font-display font-bold text-[#111111] ${
              compactHeader ? "text-lg" : "text-xl"
            }`}
          >
            Avatar Wardrobe & Milestone Shop
          </h2>
          <p className="mt-0.5 text-xs text-[#5c5954]">
            Gonta-ganti outfit karaktermu, beli item dengan koin aktivitas, dan buka koleksi limited dari umur hubungan ({daysTogether.toLocaleString("id-ID")} hari).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#ece9e2] bg-[#faf9f6] px-3 py-1.5 text-xs font-bold text-[#111111]">
            <Coins className="h-3.5 w-3.5 text-[#c78d20]" />
            {wardrobe.coins.toLocaleString("id-ID")} Koin
          </span>

          {canClaimDaily && (
            <button
              type="button"
              disabled={busyItemId !== null}
              onClick={handleClaimDaily}
              className="clay-btn-lily inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            >
              <Gift className="h-3.5 w-3.5" />
              Klaim +30 Koin
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Wardrobe"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#f5f3ee] text-[#5c5954] hover:bg-[#111111] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Feedback banners */}
      {notice && (
        <div className="rounded-xl border border-[#dce7de] bg-[#eef4ef] px-3.5 py-2 text-xs font-semibold text-[#2f573a]">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#f2dce3] bg-[#fdf2f5] px-3.5 py-2 text-xs font-semibold text-[#a1465c]">
          {error}
        </div>
      )}

      {/* Main 2-column Studio */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        {/* Left: Live Character Preview + Original vs Wardrobe Mode Switcher */}
        <div className="rounded-2xl border border-[#f2dce3] bg-[#fdf3f6] p-5 text-center lg:col-span-4">
          {/* Avatar Mode Switcher (only shown for accounts with original main sprites) */}
          {isOriginalCouple && (
            <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-white/90 p-1">
              {(
                [
                  { id: "original", label: "Avatar Utama" },
                  { id: "wardrobe", label: "Custom Outfit" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={busyItemId !== null}
                  onClick={() => handleSetAvatarMode(m.id)}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition-colors ${
                    wardrobe.avatarMode === m.id
                      ? "bg-[#111111] text-white"
                      : "text-[#5c5954] hover:text-[#111111]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex min-h-[210px] items-center justify-center py-2">
            {isOriginalCouple && wardrobe.avatarMode === "original" ? (
              <div className="flex flex-col items-center">
                <img
                  src={`/mascot/${role}.png?v=2`}
                  alt="Avatar Utama"
                  style={{ imageRendering: "pixelated" }}
                  className="pixelated h-44 w-auto object-contain"
                />
                <span className="mt-2 rounded-lg bg-white/85 px-2.5 py-1 text-[10px] font-semibold text-[#5c5954]">
                  Sprite Utama Original · 20 Ekspresi + 13 Animasi
                </span>
              </div>
            ) : (
              <LayeredAvatar
                equipped={wardrobe.equipped}
                role={role}
                size="xl"
                interactive
              />
            )}
          </div>

          <div className="mt-3 flex items-center justify-center gap-2">
            <button
              type="button"
              disabled={busyItemId !== null}
              onClick={handleReset}
              className="clay-btn-stone inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Default
            </button>
          </div>

          <div className="mt-4 rounded-xl bg-white/85 p-3 text-left text-[11px] text-[#5c5954]">
            <p className="font-semibold text-[#111111]">Cara Dapat Koin:</p>
            <p className="mt-1 leading-relaxed">
              • Klaim harian (+30) · Tulis catatan (+15) · Unggah foto galeri (+20) · Kirim sinyal kangen (+5).
            </p>
          </div>
        </div>

        {/* Right: Category Tabs + Item Grid */}
        <div className="space-y-4 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {SLOT_TABS.map((tab) => {
                const active = activeSlot === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveSlot(tab.id);
                      setError(null);
                    }}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-[#111111] text-white"
                        : "bg-[#f5f3ee] text-[#5c5954] hover:bg-[#eae7df] hover:text-[#111111]"
                    }`}
                  >
                    {tab.id === "milestones" && (
                      <Award className="h-3.5 w-3.5 text-[#f3c6d3]" />
                    )}
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <span className="rounded-lg bg-[#faf9f6] px-2.5 py-1 text-[11px] font-semibold text-[#6e6a64]">
              Koleksi {role === "her" ? "Perempuan" : "Laki-laki"} & Unisex
            </span>
          </div>

          {/* Items Grid */}
          <div className="grid max-h-[420px] grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3">
            {isOptionalSlot && (
              <button
                type="button"
                disabled={busyItemId !== null}
                onClick={() => handleEquip(activeSlot, null)}
                className={`flex flex-col items-center justify-center rounded-2xl border p-3 text-center transition-colors ${
                  wardrobe.equipped[activeSlot] === null
                    ? "border-[#111111] bg-[#fdf3f6]"
                    : "border-[#e8e5df] bg-[#faf9f6] hover:border-[#c9c5be]"
                }`}
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-white text-[#8a867f]">
                  <X className="h-5 w-5" />
                </span>
                <p className="mt-2 text-xs font-bold text-[#111111]">
                  Lepas Item
                </p>
                <span className="mt-1 rounded-md bg-[#f5f3ee] px-2 py-0.5 text-[10px] font-semibold text-[#6e6a64]">
                  Kosongkan
                </span>
              </button>
            )}

            {visibleItems.map((item) => {
              const unlocked = isItemUnlocked(
                item,
                wardrobe.ownedItems,
                daysTogether
              );
              const isEquipped = wardrobe.equipped[item.slot] === item.id;
              const daysLeft =
                item.unlockType === "milestone" && item.milestoneDays
                  ? Math.max(0, item.milestoneDays - daysTogether)
                  : 0;

              return (
                <motion.div
                  key={item.id}
                  whileHover={{ y: -1 }}
                  className={`flex flex-col justify-between rounded-2xl border p-3 transition-colors ${
                    isEquipped
                      ? "border-[#111111] bg-[#fdf3f6]"
                      : unlocked
                        ? "border-[#e8e5df] bg-white hover:border-[#c9c5be]"
                        : "border-[#ece9e2] bg-[#faf9f6]"
                  }`}
                >
                  <div>
                    <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-xl bg-[#faf9f6]">
                      {item.backSrc && (
                        <img
                          src={`${item.backSrc}?v=3`}
                          alt=""
                          style={{ imageRendering: "pixelated" }}
                          className="pixelated pointer-events-none absolute inset-0 h-full w-full object-contain"
                        />
                      )}
                      <img
                        src={`${item.src}?v=3`}
                        alt={item.name}
                        style={{ imageRendering: "pixelated" }}
                        className={`pixelated relative z-10 h-full w-full object-contain ${
                          !unlocked ? "opacity-65 grayscale-[25%]" : ""
                        }`}
                      />
                      {isEquipped && (
                        <span className="absolute right-1 top-1 z-20 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#111111] text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>

                    <p className="mt-2 truncate text-xs font-bold text-[#111111]">
                      {item.name}
                    </p>

                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {item.badge && (
                        <span className="rounded-md bg-[#f3c6d3]/65 px-1.5 py-0.5 text-[10px] font-semibold text-[#111111]">
                          {item.badge}
                        </span>
                      )}
                      {item.unlockType === "free" && (
                        <span className="rounded-md bg-[#f5f3ee] px-1.5 py-0.5 text-[10px] font-semibold text-[#5c5954]">
                          Gratis
                        </span>
                      )}
                      {item.unlockType === "coins" && unlocked && (
                        <span className="rounded-md bg-[#eef4ef] px-1.5 py-0.5 text-[10px] font-semibold text-[#2f573a]">
                          Dimiliki
                        </span>
                      )}
                      {item.unlockType === "milestone" && unlocked && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-[#eef4ef] px-1.5 py-0.5 text-[10px] font-semibold text-[#2f573a]">
                          <Sparkles className="h-2.5 w-2.5" />
                          Terbuka
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5">
                    {unlocked ? (
                      <button
                        type="button"
                        disabled={busyItemId !== null || isEquipped}
                        onClick={() => handleEquip(item.slot, item.id)}
                        className={`w-full rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
                          isEquipped
                            ? "bg-[#111111] text-white"
                            : "bg-[#f5f3ee] text-[#111111] hover:bg-[#f3c6d3]"
                        }`}
                      >
                        {isEquipped ? "Sedang Dipakai" : "Pakai"}
                      </button>
                    ) : item.unlockType === "coins" ? (
                      <button
                        type="button"
                        disabled={busyItemId !== null}
                        onClick={() => handleBuy(item)}
                        className="clay-btn-primary inline-flex w-full items-center justify-center gap-1 py-1.5 text-[11px]"
                      >
                        <ShoppingBag className="h-3 w-3" />
                        Beli · {item.priceCoins} Koin
                      </button>
                    ) : (
                      <div className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-[#f0ede7] py-1.5 text-[10px] font-semibold text-[#6e6a64]">
                        <Lock className="h-3 w-3" />
                        {daysLeft} hari lagi
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
