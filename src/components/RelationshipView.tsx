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
    <div className="space-y-10 pb-12">
      {/* MODE SOLO (Jomblo bisa langsung pakai ruang pribadi & connect kapan saja!) */}
      {isSolo ? (
        <>
          <section className="clay-tray">
            <div className="clay-surface p-6 sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#f5f3ee] px-3 py-1 text-xs font-semibold text-[#4a4742]">
                  <Sparkles className="h-3.5 w-3.5 text-[#9c4c61]" />
                  Mode Solo · Ruang Pribadi
                </span>

                <button
                  type="button"
                  onClick={() => setWardrobeOpen(true)}
                  className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                >
                  <Shirt className="h-3.5 w-3.5" />
                  Wardrobe & Outfit
                </button>
              </div>

              <h1 className="font-display mt-4 text-3xl font-bold leading-[1.06] text-[#111111] sm:text-5xl">
                Hai {profile.name},
                <br />
                selamat datang di ruangmu.
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#5c5954]">
                Pakai catatan, galeri, kirim lagu publik, dan kustomisasi avatar sepuasnya. Nanti kalau sudah punya pasangan, tinggal hubungkan kapan saja!
              </p>

              {/* 3 Zero-Tutorial Quick Action Cards */}
              <div className="mt-7 grid gap-3 sm:grid-cols-3">
                <Link
                  href="/catatan"
                  className="group rounded-2xl border border-[#ece9e2] bg-[#faf9f6] p-4 transition-colors hover:border-[#111111] hover:bg-white"
                >
                  <BookHeart className="h-5 w-5 text-[#9c4c61]" />
                  <p className="font-display mt-2.5 text-sm font-bold text-[#111111]">
                    Catatan Pribadi
                  </p>
                  <p className="mt-0.5 text-xs text-[#6e6a64]">
                    Tulis jurnal & mood harian (+15 koin)
                  </p>
                </Link>

                <Link
                  href="/galeri"
                  className="group rounded-2xl border border-[#ece9e2] bg-[#faf9f6] p-4 transition-colors hover:border-[#111111] hover:bg-white"
                >
                  <Images className="h-5 w-5 text-[#2f573a]" />
                  <p className="font-display mt-2.5 text-sm font-bold text-[#111111]">
                    Galeri Ber-folder
                  </p>
                  <p className="mt-0.5 text-xs text-[#6e6a64]">
                    Simpan foto kenangan rapi (+20 koin)
                  </p>
                </Link>

                <Link
                  href="/lagu"
                  className="group rounded-2xl border border-[#ece9e2] bg-[#faf9f6] p-4 transition-colors hover:border-[#111111] hover:bg-white"
                >
                  <Music2 className="h-5 w-5 text-[#111111]" />
                  <p className="font-display mt-2.5 text-sm font-bold text-[#111111]">
                    Kirim Lagu Publik
                  </p>
                  <p className="mt-0.5 text-xs text-[#6e6a64]">
                    Kirim lagu ke seseorang atau cari namamu
                  </p>
                </Link>
              </div>
            </div>
          </section>

          {/* Inviting Couple Upgrade Banner */}
          <section className="clay-tray-lily">
            <div className="clay-surface flex flex-wrap items-center justify-between gap-4 p-6 sm:p-8">
              <div className="max-w-xl">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#fdf2f5] px-2.5 py-1 text-[11px] font-semibold text-[#9c4c61]">
                  <HeartHandshake className="h-3.5 w-3.5" />
                  Opsional · Kapan Saja Siap
                </span>
                <h2 className="font-display mt-2.5 text-2xl font-bold text-[#111111]">
                  Sudah punya pasangan? Hubungkan sekarang.
                </h2>
                <p className="mt-1 text-sm text-[#5c5954]">
                  Tukar 1 Kode Pasangan untuk membuka counter Lama Hubungan, Sinyal Kangen interaktif, AI Pet pasangan, dan item Limited seperti Ring Halo Emas 1 Tahun.
                </p>
              </div>

              <Link
                href="/profil"
                className="clay-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm"
              >
                Hubungkan Pasangan
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        </>
      ) : (
        <>
          {/* Clay Editorial Header + Live Counter */}
          <section className="clay-tray">
        <div className="clay-surface p-6 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-xl bg-[#f5f3ee] px-3 py-1 text-xs font-semibold text-[#4a4742]">
              <CalendarHeart className="h-3.5 w-3.5 text-[#111111]" />
              Sejak {formatShortDate(new Date(profile.startDate))} ·{" "}
              <span className="font-mono-code text-[#111111]">
                {duration.totalDays.toLocaleString("id-ID")} hari
              </span>
            </div>

            <button
              type="button"
              onClick={() => setWardrobeOpen(true)}
              className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              <Shirt className="h-3.5 w-3.5" />
              Wardrobe & Outfit
            </button>
          </div>

          <h1 className="font-display mt-4 text-3xl font-bold leading-[1.06] text-[#111111] sm:text-5xl">
            Hai {profile.name},
            <br />
            ini waktu kita berdua.
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-[#5c5954]">
            {partnerOnline
              ? `${profile.partnerName} lagi online bareng kamu sekarang.`
              : `Karaktermu aktif jalan-jalan & memanjat di tepi layar—bisa kamu angkat juga!`}
          </p>

          {/* Live Counter Grid (also interactive solid platforms for the character!) */}
          <div className="mt-7 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
            {counterBlocks.map((block) => (
              <div
                key={block.label}
                data-shimeji-platform={`counter-${block.label}`}
                className="rounded-2xl border border-[#ece9e2] bg-[#faf9f6] px-2 py-3.5 text-center"
              >
                <div className="font-mono-code text-2xl font-bold tabular-nums text-[#111111] sm:text-3xl">
                  {String(block.value).padStart(2, "0")}
                </div>
                <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#7d7972]">
                  {block.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Kirim Sinyal Kangen & Emoji (Clay Nested Tray + Character A -> B Stage) */}
      <section className="clay-tray-lily">
        <div className="clay-surface p-6 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#fdf2f5] px-2.5 py-1 text-[11px] font-semibold text-[#9c4c61]">
                <Sparkles className="h-3.5 w-3.5" />
                Animasi & Notifikasi HP
              </span>
              <h2 className="font-display mt-2.5 text-2xl font-bold text-[#111111]">
                Kirim Sinyal Kangen ke {profile.partnerName}
              </h2>
              <p className="mt-1 text-sm text-[#5c5954]">
                Karaktermu langsung berlari ke {profile.partnerName} secara realtime + masuk jadi notifikasi HP.
              </p>
            </div>
          </div>

          {/* Subtle Delivery Status (Live Animation if Online vs Push Notif Only if Offline) */}
          {pingFeedback && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#ece9e2] bg-[#faf9f6] px-3.5 py-2 text-xs font-semibold text-[#4a4742]">
              <BellRing className="h-3.5 w-3.5 text-[#9c4c61]" />
              <span>{pingFeedback}</span>
            </div>
          )}

          {/* Clay-style Crisp Action Grid */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {PING_PRESETS.map((preset) => (
              <motion.button
                key={preset.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={sendingId !== null}
                onClick={() => handleSendPing(preset)}
                className="group flex items-center justify-between rounded-2xl border border-[#e8e5df] bg-[#faf9f6] px-4 py-3.5 text-left transition-colors hover:border-[#e6beca] hover:bg-[#fdf2f5] disabled:opacity-50"
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{preset.emoji}</span>
                  <div>
                    <p className="font-display text-sm font-bold text-[#111111]">
                      {preset.label}
                    </p>
                    <p className="text-[11px] text-[#7a7670]">
                      Kirim ke {profile.partnerName}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#a39f98] transition-transform group-hover:translate-x-0.5 group-hover:text-[#111111]" />
              </motion.button>
            ))}
          </div>

          {/* Recent Pings */}
          {pings.length > 0 && (
            <div className="mt-5 rounded-2xl bg-[#f5f3ee] p-4">
              <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6e6a64]">
                <Clock className="h-3.5 w-3.5" />
                Sinyal Terakhir
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {pings.slice(0, 4).map((p) => {
                  const senderName =
                    p.sender_key === profile.partnerKey
                      ? profile.name
                      : profile.partnerName;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs text-[#3b3936]"
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-base">{p.emoji}</span>
                        <span>
                          <strong>{senderName}</strong> kirim{" "}
                          <span className="font-semibold text-[#111111]">
                            {p.label}
                          </span>
                        </span>
                      </span>
                      <span className="text-[11px] text-[#8a867f]">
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

      {/* Bottom 2-Column Clay Cards: Mensiversary + Milestones */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="clay-tray-sage">
          <div className="clay-surface flex h-full flex-col justify-between p-6">
            <div>
              <span className="inline-block rounded-lg bg-[#eef4ef] px-2.5 py-1 text-[11px] font-semibold text-[#2f573a]">
                Momen Berikutnya
              </span>
              <h2 className="font-display mt-3 flex items-center gap-2 text-2xl font-bold text-[#111111]">
                {duration.isAnniversaryToday ? (
                  <>
                    <PartyPopper className="h-5 w-5 text-[#9c4c61]" />
                    Selamat Anniversary Hari Ini!
                  </>
                ) : duration.isMensiversaryToday ? (
                  <>
                    <Flower2 className="h-5 w-5 text-[#9c4c61]" />
                    Selamat Mensiversary Hari Ini!
                  </>
                ) : (
                  `Bulan ke-${duration.nextMensiversaryCount} Kita`
                )}
              </h2>
              <p className="mt-1.5 text-sm text-[#5c5954]">
                {duration.daysUntilNextMensiversary === 0
                  ? "Hari spesial kita jatuh tepat hari ini."
                  : `${duration.daysUntilNextMensiversary} hari lagi menuju ${formatShortDate(
                      duration.nextMensiversaryDate
                    )}.`}
              </p>
            </div>

            <div className="mt-6 flex items-center justify-between rounded-2xl bg-[#f5f3ee] px-4 py-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4a4742]">
                <Flower2 className="h-4 w-4 text-[#9c4c61]" />
                Tetap tumbuh bareng seperti bunga lily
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
        </div>

        <div className="clay-tray">
          <div className="clay-surface p-6">
            <span className="inline-block rounded-lg bg-[#fdf2f5] px-2.5 py-1 text-[11px] font-semibold text-[#9c4c61]">
              Jejak Langkah
            </span>
            <h2 className="font-display mt-3 text-2xl font-bold text-[#111111]">
              Milestone Kita
            </h2>

            <div className="mt-4 space-y-3">
              {milestones.map((m) => {
                const reached = duration.totalDays >= m.days;
                const pct = Math.min(
                  100,
                  Math.round((duration.totalDays / m.days) * 100)
                );
                return (
                  <div key={m.days} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#111111]">
                        {m.label}
                      </span>
                      <span className="font-mono-code text-[11px] text-[#6e6a64]">
                        {reached ? "Tercapai" : `${pct}%`}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#f0ede7]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          reached ? "bg-[#3f6f4c]" : "bg-[#e3a3b6]"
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
