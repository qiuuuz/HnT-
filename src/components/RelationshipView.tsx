"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  BellRing,
  BookHeart,
  CalendarHeart,
  Clock,
  Flower2,
  HeartHandshake,
  Images,
  Music2,
  PartyPopper,
  Shirt,
  Sparkles,
} from "lucide-react";
import { useCouple } from "@/components/CoupleContext";
import { LayeredAvatar } from "@/components/LayeredAvatar";
import { WardrobeStudio } from "@/components/WardrobeStudio";
import type { PingAnimationData } from "@/components/MascotPingStage";
import {
  calculateRelationshipDuration,
  type DurationBreakdown,
} from "@/lib/duration";
import { PING_PRESETS, type PingItem, type PingPreset } from "@/types";

function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "baru saja";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

export function RelationshipView() {
  const {
    profile,
    partnerOnline,
    myWardrobe,
    partnerWardrobe,
    updateMyWardrobeLocal,
    onPingReceived,
    triggerLocalPingBurst,
  } = useCouple();
  const [duration, setDuration] = useState<DurationBreakdown>(() =>
    calculateRelationshipDuration(profile.startDate)
  );
  const [pingFeedback, setPingFeedback] = useState<string | null>(null);
  const [pings, setPings] = useState<PingItem[]>([]);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);

  const myAvatarMode = myWardrobe?.avatarMode || "original";
  const partnerAvatarMode = partnerWardrobe?.avatarMode || "original";
  const myOutfit = myWardrobe?.equipped || null;
  const partnerOutfit = partnerWardrobe?.equipped || null;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setDuration(calculateRelationshipDuration(profile.startDate));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [profile.startDate]);

  const fetchPings = useCallback(async () => {
    try {
      const res = await fetch("/api/pings", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { pings: PingItem[] };
      setPings(data.pings || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchPings();
    return onPingReceived(() => {
      fetchPings();
    });
  }, [fetchPings, onPingReceived]);

  async function handleSendPing(preset: PingPreset) {
    if (sendingId) return;
    setSendingId(preset.id);

    const animData: PingAnimationData = {
      id: `${preset.id}-${Date.now()}`,
      senderRole: profile.role,
      senderName: profile.name,
      receiverRole: profile.partnerRole,
      receiverName: profile.partnerName,
      emoji: preset.emoji,
      label: preset.label,
      expression: preset.expression,
    };

    // Only play live unboxed character animation if partner is currently active in Web/PWA/APK;
    // otherwise send Push Notification quietly without popping up a big animation box!
    if (partnerOnline) {
      triggerLocalPingBurst(animData);
      setPingFeedback(
        `${profile.partnerName} sedang buka aplikasi — animasi ${preset.label} langsung muncul di layarnya!`
      );
      confetti({
        particleCount: 24,
        spread: 50,
        origin: { y: 0.72 },
        colors: ["#F3C6D3", "#111111", "#8FA893"],
      });
    } else {
      setPingFeedback(
        `${profile.partnerName} sedang tidak buka web/PWA — sinyal ${preset.label} terkirim sebagai notifikasi HP.`
      );
    }

    try {
      await fetch("/api/pings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ presetId: preset.id }),
      });
      await fetchPings();
    } finally {
      setSendingId(null);
    }
  }

  const counterBlocks = [
    { label: "Tahun", value: duration.years },
    { label: "Bulan", value: duration.months },
    { label: "Hari", value: duration.days },
    { label: "Jam", value: duration.hours },
    { label: "Menit", value: duration.minutes },
    { label: "Detik", value: duration.seconds },
  ];

  const milestones = [
    { days: 100, label: "100 Hari Bersama" },
    { days: 365, label: "1 Tahun Penuh Cerita" },
    { days: 500, label: "500 Hari Saling Jaga" },
    { days: 730, label: "2 Tahun Makin Erat" },
    { days: 1000, label: "1.000 Hari & Seterusnya" },
  ];

  const isSolo = profile.isPaired === false;

  return (
    <div className="space-y-12 pb-16">
      {/* MODE SOLO (Jomblo bisa langsung pakai ruang pribadi & connect kapan saja!) */}
      {isSolo ? (
        <>
          <section className="clay-surface p-8 sm:p-11">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="pill-well-lily inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-[#9c4c61]">
                <Sparkles className="h-3.5 w-3.5" />
                Ruang Pribadi
              </span>

              <button
                type="button"
                onClick={() => setWardrobeOpen(true)}
                className="pill-lily inline-flex items-center gap-2 px-5 py-2.5 text-xs"
              >
                <Shirt className="h-3.5 w-3.5" />
                Wardrobe
              </button>
            </div>

            <h1 className="font-display mt-6 text-3xl font-bold leading-[1.1] text-[#181617] sm:text-5xl">
              Hai {profile.name},
              <br />
              selamat datang.
            </h1>

            <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#5f5b58]">
              Pilih aktivitas di bawah. Kalau sudah punya pasangan, kamu bisa hubungkan kapan saja.
            </p>

            {/* 3 Airy Zero-Tutorial Quick Action Cards */}
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              <Link
                href="/catatan"
                className="pill-well group p-6 transition-transform hover:-translate-y-0.5"
              >
                <BookHeart className="h-5 w-5 text-[#9c4c61]" />
                <p className="font-display mt-3.5 text-base font-bold text-[#181617]">
                  Catatan
                </p>
                <p className="mt-1 text-xs text-[#6e6a64]">
                  Tulis cerita & mood harian
                </p>
              </Link>

              <Link
                href="/galeri"
                className="pill-well group p-6 transition-transform hover:-translate-y-0.5"
              >
                <Images className="h-5 w-5 text-[#2f573a]" />
                <p className="font-display mt-3.5 text-base font-bold text-[#181617]">
                  Galeri
                </p>
                <p className="mt-1 text-xs text-[#6e6a64]">
                  Simpan foto rapi per folder
                </p>
              </Link>

              <Link
                href="/lagu"
                className="pill-well group p-6 transition-transform hover:-translate-y-0.5"
              >
                <Music2 className="h-5 w-5 text-[#181617]" />
                <p className="font-display mt-3.5 text-base font-bold text-[#181617]">
                  Kirim Lagu
                </p>
                <p className="mt-1 text-xs text-[#6e6a64]">
                  Pesan lagu di ruang publik
                </p>
              </Link>
            </div>
          </section>

          {/* Inviting Couple Upgrade Banner */}
          <section className="clay-tray-lily">
            <div className="clay-surface flex flex-wrap items-center justify-between gap-5 p-7 sm:p-9">
              <div className="max-w-lg">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9c4c61]">
                  <HeartHandshake className="h-4 w-4" />
                  Opsional
                </span>
                <h2 className="font-display mt-1.5 text-2xl font-bold text-[#181617]">
                  Sudah punya pasangan?
                </h2>
                <p className="mt-1.5 text-sm text-[#5f5b58]">
                  Tukar Kode Pasangan untuk membuka counter waktu, sinyal kangen, dan AI Pet berdua.
                </p>
              </div>

              <Link
                href="/profil"
                className="pill-lily inline-flex items-center gap-2 px-6 py-3 text-sm"
              >
                Hubungkan
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        </>
      ) : (
        <>
          {/* Airy Header + Soft Tactile Counter Capsules */}
          <section className="clay-surface p-8 sm:p-11">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="pill-well inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#5f5b58]">
                <CalendarHeart className="h-3.5 w-3.5 text-[#9c4c61]" />
                <span>Sejak {formatShortDate(new Date(profile.startDate))}</span>
                <span className="text-[#cbc6c0]">·</span>
                <span className="font-mono-code text-[#181617]">
                  {duration.totalDays.toLocaleString("id-ID")} hari
                </span>
              </div>

              <button
                type="button"
                onClick={() => setWardrobeOpen(true)}
                className="pill-lily inline-flex items-center gap-2 px-5 py-2.5 text-xs"
              >
                <Shirt className="h-3.5 w-3.5" />
                Wardrobe
              </button>
            </div>

            <h1 className="font-display mt-6 text-3xl font-bold leading-[1.1] text-[#181617] sm:text-5xl">
              Hai {profile.name},
              <br />
              ini waktu kita berdua.
            </h1>

            <p className="mt-3 text-sm text-[#5f5b58]">
              {partnerOnline
                ? `${profile.partnerName} sedang online bareng kamu sekarang.`
                : `Menghitung setiap detik bersama ${profile.partnerName}.`}
            </p>

            {/* Live Counter Grid — soft white inner-shadow capsules */}
            <div className="mt-8 grid grid-cols-3 gap-3.5 sm:grid-cols-6">
              {counterBlocks.map((block) => (
                <div
                  key={block.label}
                  data-shimeji-platform={`counter-${block.label}`}
                  className="pill-well px-3 py-4 text-center"
                >
                  <div className="font-mono-code text-2xl font-bold tabular-nums text-[#181617] sm:text-3xl">
                    {String(block.value).padStart(2, "0")}
                  </div>
                  <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[#8a857f]">
                    {block.label}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Kirim Sinyal Kangen — ultra-clean tactile pill buttons */}
          <section className="clay-tray-lily">
            <div className="clay-surface p-7 sm:p-9">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#181617]">
                    Kirim Sinyal ke {profile.partnerName}
                  </h2>
                  <p className="mt-1 text-sm text-[#5f5b58]">
                    Ketuk salah satu untuk kirim animasi langsung atau notifikasi HP.
                  </p>
                </div>
              </div>

              {/* Reserved height status slot so clicking a button NEVER shifts button positions! */}
              <div className="mt-4 min-h-[36px]">
                {pingFeedback && (
                  <div className="pill-well-lily inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#7a354a]">
                    <BellRing className="h-3.5 w-3.5" />
                    <span>{pingFeedback}</span>
                  </div>
                )}
              </div>

              {/* Tactile Capsule Action Grid */}
              <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3">
                {PING_PRESETS.map((preset, idx) => (
                  <motion.button
                    key={preset.id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    disabled={sendingId !== null}
                    onClick={() => handleSendPing(preset)}
                    className={`${
                      idx % 2 === 0 ? "pill-lily" : "pill-white"
                    } flex items-center justify-center gap-2.5 px-5 py-4 text-sm disabled:opacity-50`}
                  >
                    <span className="text-xl">{preset.emoji}</span>
                    <span className="font-display font-bold">{preset.label}</span>
                  </motion.button>
                ))}
              </div>

              {/* Recent Pings — compact & quiet */}
              {pings.length > 0 && (
                <div className="mt-7 border-t border-[#f2ece6] pt-5">
                  <p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8a857f]">
                    <Clock className="h-3.5 w-3.5" />
                    Terakhir Dikirim
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {pings.slice(0, 4).map((p) => {
                      const senderName =
                        p.sender_key === profile.partnerKey
                          ? profile.name
                          : profile.partnerName;
                      return (
                        <div
                          key={p.id}
                          className="pill-well inline-flex items-center gap-2 px-3.5 py-2 text-xs text-[#3b3936]"
                        >
                          <span>{p.emoji}</span>
                          <span>
                            <strong>{senderName}</strong> · {p.label}
                          </span>
                          <span className="text-[11px] text-[#918c87]">
                            {formatRelativeTime(p.created_at)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Bottom 2-Column Airy Summary Cards */}
          <div className="grid gap-6 md:grid-cols-2">
            <div className="clay-surface flex h-full flex-col justify-between p-7 sm:p-8">
              <div>
                <span className="inline-block rounded-full bg-[#eff5f0] px-3.5 py-1 text-[11px] font-semibold text-[#2f573a]">
                  Momen Berikutnya
                </span>
                <h2 className="font-display mt-4 flex items-center gap-2 text-2xl font-bold text-[#181617]">
                  {duration.isAnniversaryToday ? (
                    <>
                      <PartyPopper className="h-5 w-5 text-[#9c4c61]" />
                      Selamat Anniversary!
                    </>
                  ) : duration.isMensiversaryToday ? (
                    <>
                      <Flower2 className="h-5 w-5 text-[#9c4c61]" />
                      Selamat Mensiversary!
                    </>
                  ) : (
                    `Bulan ke-${duration.nextMensiversaryCount}`
                  )}
                </h2>
                <p className="mt-2 text-sm text-[#5f5b58]">
                  {duration.daysUntilNextMensiversary === 0
                    ? "Hari spesial kita jatuh tepat hari ini."
                    : `${duration.daysUntilNextMensiversary} hari lagi menuju ${formatShortDate(
                        duration.nextMensiversaryDate
                      )}.`}
                </p>
              </div>

              <div className="pill-well mt-7 flex items-center justify-between px-5 py-3.5">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#5f5b58]">
                  <Flower2 className="h-4 w-4 text-[#9c4c61]" />
                  Tumbuh bareng
                </span>
                {myAvatarMode === "original" && partnerAvatarMode === "original" ? (
                  <img
                    src="/mascot/couple.png"
                    alt="Couple"
                    className="pixelated h-10 w-auto"
                  />
                ) : (
                  <div className="flex items-end -space-x-3">
                    <LayeredAvatar
                      equipped={myOutfit}
                      role={profile.role}
                      size="xs"
                    />
                    <LayeredAvatar
                      equipped={partnerOutfit}
                      role={profile.partnerRole}
                      size="xs"
                      flipLeft
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="clay-surface p-7 sm:p-8">
              <span className="inline-block rounded-full bg-[#fdf3f7] px-3.5 py-1 text-[11px] font-semibold text-[#9c4c61]">
                Milestone
              </span>
              <h2 className="font-display mt-4 text-2xl font-bold text-[#181617]">
                Jejak Langkah Kita
              </h2>

              <div className="mt-5 space-y-4">
                {milestones.map((m) => {
                  const reached = duration.totalDays >= m.days;
                  const pct = Math.min(
                    100,
                    Math.round((duration.totalDays / m.days) * 100)
                  );
                  return (
                    <div key={m.days} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#181617]">
                          {m.label}
                        </span>
                        <span className="font-mono-code text-[11px] text-[#7a7570]">
                          {reached ? "Tercapai" : `${pct}%`}
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-[#f3efea] shadow-inner">
                        <div
                          className={`h-full rounded-full transition-all ${
                            reached ? "bg-[#5b8e68]" : "bg-[#f1b3cb]"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
      {/* Wardrobe & Milestone Shop Modal */}
      <AnimatePresence>
        {wardrobeOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setWardrobeOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:p-6"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="clay-tray max-h-[90dvh] w-full max-w-4xl overflow-y-auto"
            >
              <div className="clay-surface p-5 sm:p-6">
                <WardrobeStudio
                  compactHeader
                  onOutfitUpdated={(next, mode) => {
                    updateMyWardrobeLocal(next, mode);
                  }}
                  onClose={() => setWardrobeOpen(false)}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
