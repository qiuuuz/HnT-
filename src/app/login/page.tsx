"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import confetti from "canvas-confetti";
import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import {
  ArrowDown,
  ArrowRight,
  BookHeart,
  Delete,
  Flower,
  Flower2,
  FolderOpen,
  Heart,
  HeartHandshake,
  Images,
  KeyRound,
  Leaf,
  Lock,
  LogIn,
  Music2,
  Sparkles,
  Sprout,
  UserPlus,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { InteractiveMascot } from "@/components/InteractiveMascot";
import {
  ThreeLilyAsciiHero,
  type LilyRenderMode,
} from "@/components/ThreeLilyAsciiHero";
import { getLilyGrowthStage, type LilyGrowthStage } from "@/lib/lily3d-ascii";

const MAX_PIN = 6;

const FEATURE_TABS = [
  {
    id: "duration",
    label: "Lama Hubungan",
    icon: Heart,
    heading: "Setiap detik bersama, terhitung rapi.",
    desc: "Penghitung waktu berjalan dari hari pertama, hitung mundur mensiversary, dan milestone perjalanan kalian berdua.",
    badge: "Live Counter",
    trayClass: "bg-[#fdf2f5] border-[#f2dce3]",
    previewTitle: "763 Hari Bersama",
    previewMeta: "02 Thn · 01 Bln · 02 Hari · Live",
    previewPill: "Karakter sesuai siapa yang login",
  },
  {
    id: "notes",
    label: "Catatan Berdua",
    icon: BookHeart,
    heading: "Surat kecil yang muncul seketika.",
    desc: "Tulis pesan, daftar kencan, atau pengingat manis dengan warna kartu dan ekspresi maskotmu—langsung sinkron di HP pasangan.",
    badge: "Realtime Sync",
    trayClass: "bg-[#f5f3ee] border-[#e8e4dc]",
    previewTitle: "List kencan minggu ini",
    previewMeta: "Matcha, foto di taman, & nonton bareng",
    previewPill: "Update realtime tanpa refresh",
  },
  {
    id: "gallery",
    label: "Galeri Ber-folder",
    icon: Images,
    heading: "Album rapi, dijaga bersama.",
    desc: "Kelompokkan foto ke dalam folder kategori. Mau hapus foto atau folder? Harus dapat persetujuan pasangan terlebih dahulu.",
    badge: "Persetujuan Bersama",
    trayClass: "bg-[#eef4ef] border-[#dce7de]",
    previewTitle: "Folder: Kencan Lucu",
    previewMeta: "Hapus foto/folder wajib disetujui berdua",
    previewPill: "Bucket privat & aman",
    previewIcon: FolderOpen,
  },
  {
    id: "ping",
    label: "Sinyal Kangen",
    icon: Sparkles,
    heading: "Karaktermu berlari mengirim peluk.",
    desc: "Kirim efek kangen, peluk, atau semangat—karaktermu langsung beranimasi menghampiri pasangan & masuk jadi notifikasi HP.",
    badge: "PWA Push Notif",
    trayClass: "bg-[#fdf2f5] border-[#f2dce3]",
    previewTitle: "Sinyal Kangen terkirim!",
    previewMeta: "Karakter A berlari ke Karakter B",
    previewPill: "Install sebagai WebAPK di HP",
    previewIcon: HeartHandshake,
  },
];

function StagePhaseIcon({ phase }: { phase: LilyGrowthStage["phase"] }) {
  if (phase === "bulb") return <Sprout className="h-3.5 w-3.5 text-[#2f573a]" />;
  if (phase === "leaves") return <Leaf className="h-3.5 w-3.5 text-[#2f573a]" />;
  if (phase === "bud") return <Flower className="h-3.5 w-3.5 text-[#9c4c61]" />;
  return <Flower2 className="h-3.5 w-3.5 text-[#9c4c61]" />;
}

export default function LoginPage() {
  const router = useRouter();
  const heroTrackRef = useRef<HTMLElement | null>(null);
  const pinSectionRef = useRef<HTMLElement | null>(null);
  const showcaseRef = useRef<HTMLElement | null>(null);

  const [renderMode, setRenderMode] = useState<LilyRenderMode>("ascii");
  const [activeTab, setActiveTab] = useState(FEATURE_TABS[0].id);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [stage, setStage] = useState<LilyGrowthStage>(() =>
    getLilyGrowthStage(0)
  );
  // Returning PWA/WebAPK user detection:
  // tracks authenticated account, approval status, and whether active PIN session is unlocked
  const [deviceInfo, setDeviceInfo] = useState<{
    checked: boolean;
    authenticated: boolean;
    linked: boolean;
    approved: boolean;
    hasActiveSession: boolean;
    email?: string;
    displayName?: string;
    mascotPreset?: "him" | "her" | "custom";
    hasPin?: boolean;
  }>({
    checked: false,
    authenticated: false,
    linked: false,
    approved: false,
    hasActiveSession: false,
  });
  const [showFullHomepage, setShowFullHomepage] = useState(false);

  useEffect(() => {
    fetch("/api/auth/device", { cache: "no-store" })
      .then((r) => r.json())
      .then(
        (d: {
          authenticated?: boolean;
          linked?: boolean;
          approved?: boolean;
          hasActiveSession?: boolean;
          email?: string;
          displayName?: string;
          mascotPreset?: "him" | "her" | "custom";
          hasPin?: boolean;
        }) => {
          setDeviceInfo({
            checked: true,
            authenticated: Boolean(d.authenticated),
            linked: Boolean(d.linked),
            approved: Boolean(d.approved),
            hasActiveSession: Boolean(d.hasActiveSession),
            email: d.email,
            displayName: d.displayName,
            mascotPreset: d.mascotPreset,
            hasPin: d.hasPin,
          });
        }
      )
      .catch(() =>
        setDeviceInfo({
          checked: true,
          authenticated: false,
          linked: false,
          approved: false,
          hasActiveSession: false,
        })
      );
  }, []);

  const { scrollYProgress } = useScroll();
  const progressBar = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    restDelta: 0.001,
  });

  const handleProgressChange = useCallback((progress: number) => {
    const next = getLilyGrowthStage(progress);
    setStage((prev) => (prev.day === next.day ? prev : next));
  }, []);

  const submitPin = useCallback(
    async (value: string) => {
      if (!value || submitting) return;
      setSubmitting(true);
      setError(null);
      try {
        const isFirstTimeSetup = deviceInfo.linked && deviceInfo.hasPin === false;
        const endpoint = isFirstTimeSetup ? "/api/auth/pin-setup" : "/api/auth/login";
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin: value }),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string };

        if (!res.ok || !data.ok) {
          setError(data.error || "PIN belum cocok nih~");
          setPin("");
          setShakeKey((k) => k + 1);
          setSubmitting(false);
          return;
        }

        confetti({
          particleCount: 60,
          spread: 72,
          origin: { y: 0.6 },
          colors: ["#F3C6D3", "#111111", "#8FA893", "#FBE4EA"],
        });

        router.replace("/");
        router.refresh();
      } catch {
        setError("Koneksi terganggu, coba lagi ya.");
        setSubmitting(false);
      }
    },
    [deviceInfo.hasPin, deviceInfo.linked, router, submitting]
  );

  const appendDigit = useCallback(
    (digit: string) => {
      if (submitting) return;
      setError(null);
      setPin((prev) => (prev.length < MAX_PIN ? prev + digit : prev));
    },
    [submitting]
  );

  const backspace = useCallback(() => {
    if (submitting) return;
    setPin((prev) => prev.slice(0, -1));
  }, [submitting]);

  const isPinScreenVisible =
    deviceInfo.checked &&
    deviceInfo.linked &&
    !deviceInfo.hasActiveSession &&
    !showFullHomepage;

  useEffect(() => {
    if (!isPinScreenVisible) return;
    function onKeyDown(e: KeyboardEvent) {
      if (/^[0-9]$/.test(e.key)) {
        appendDigit(e.key);
      } else if (e.key === "Backspace") {
        backspace();
      } else if (e.key === "Enter" && pin.length >= 4) {
        submitPin(pin);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [appendDigit, backspace, isPinScreenVisible, pin, submitPin]);

  const currentTab =
    FEATURE_TABS.find((t) => t.id === activeTab) || FEATURE_TABS[0];

  async function handleSwitchAccount() {
    await fetch("/api/auth/device", { method: "DELETE" });
    setDeviceInfo({
      checked: true,
      authenticated: false,
      linked: false,
      approved: false,
      hasActiveSession: false,
    });
    setShowFullHomepage(false);
    setPin("");
    setError(null);
  }

  async function handleLockSession() {
    await fetch("/api/auth/logout", { method: "POST" });
    setDeviceInfo((prev) => ({ ...prev, hasActiveSession: false }));
    setShowFullHomepage(false);
    setPin("");
    setError(null);
  }

  // Returning Web / PWA / WebAPK user -> Instant PIN-Only Unlock Screen (strictly bound to this account!)
  if (isPinScreenVisible) {
    const isSetup = deviceInfo.hasPin === false;
    const roleMode = deviceInfo.mascotPreset === "her" ? "her" : "him";

    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-white px-4 py-10 text-[#111111]">
        <div className="w-full max-w-sm text-center">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#eef4ef] px-3 py-1 text-xs font-semibold text-[#2f573a]">
            <Lock className="h-3.5 w-3.5" />
            {deviceInfo.email}
          </span>

          <h1 className="font-display mt-3 text-3xl font-bold text-[#111111]">
            {isSetup
              ? `Buat PIN Pribadimu`
              : `Hai ${deviceInfo.displayName || "Kamu"}!`}
          </h1>
          <p className="mt-1.5 text-xs text-[#5c5954]">
            {isSetup
              ? "Pilih 4–6 digit PIN rahasiamu sendiri (terenkripsi, Developer tidak bisa tahu)."
              : "Masukkan PIN untuk membuka ruang kalian berdua."}
          </p>

          <motion.div
            key={shakeKey}
            animate={shakeKey > 0 ? { x: [0, -10, 10, -7, 7, 0] } : { x: 0 }}
            transition={{ duration: 0.35 }}
            className="clay-tray mt-6"
          >
            <div className="clay-surface px-6 py-7">
              <div className="mb-3 flex justify-center">
                <InteractiveMascot
                  mode={roleMode}
                  expression={error ? "06-sad" : "01-happy"}
                  size="sm"
                />
              </div>

              <div className="my-5 flex items-center justify-center gap-3">
                {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => {
                  const filled = i < pin.length;
                  return (
                    <motion.span
                      key={i}
                      animate={filled ? { scale: [1, 1.3, 1] } : { scale: 1 }}
                      className={`h-3 w-3 rounded-full border transition-colors ${
                        filled
                          ? "border-[#111111] bg-[#111111]"
                          : "border-[#d8d4cc] bg-[#f5f3ee]"
                      }`}
                    />
                  );
                })}
              </div>

              {error && (
                <p className="mb-4 rounded-xl bg-[#fdf2f5] px-3 py-2 text-xs font-semibold text-[#a1465c]">
                  {error}
                </p>
              )}

              <div className="mx-auto grid max-w-[244px] grid-cols-3 gap-2.5">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                  <motion.button
                    key={digit}
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => appendDigit(digit)}
                    className="font-display flex h-13 items-center justify-center rounded-xl border border-[#e8e5df] bg-[#faf9f6] text-lg font-bold text-[#111111] transition-colors hover:border-[#e6beca] hover:bg-[#fdf2f5]"
                  >
                    {digit}
                  </motion.button>
                ))}

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={backspace}
                  aria-label="Hapus satu angka"
                  className="flex h-13 items-center justify-center rounded-xl bg-[#f5f3ee] text-[#5c5954] hover:bg-[#eae7e0]"
                >
                  <Delete className="h-4 w-4" />
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => appendDigit("0")}
                  className="font-display flex h-13 items-center justify-center rounded-xl border border-[#e8e5df] bg-[#faf9f6] text-lg font-bold text-[#111111] transition-colors hover:border-[#e6beca] hover:bg-[#fdf2f5]"
                >
                  0
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  disabled={pin.length < 4 || submitting}
                  onClick={() => submitPin(pin)}
                  className="clay-btn-primary flex h-13 items-center justify-center text-sm disabled:opacity-40"
                >
                  {submitting ? "..." : <ArrowRight className="h-4 w-4" />}
                </motion.button>
              </div>
            </div>

            <div className="flex items-center justify-between px-3 pb-1 pt-2.5 text-[11px] font-medium text-[#7b7770]">
              <button
                type="button"
                onClick={() => setShowFullHomepage(true)}
                className="underline hover:text-[#111111]"
              >
                Lihat Homepage Lily
              </button>
              <button
                type="button"
                onClick={handleSwitchAccount}
                className="hover:text-[#111111]"
              >
                Ganti Akun
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative bg-white text-[#111111]">
      {/* Ultra-thin Soft Pink Lily scroll progress hairline */}
      <motion.div
        style={{ scaleX: progressBar, transformOrigin: "0% 50%" }}
        className="fixed inset-x-0 top-0 z-50 h-[2.5px] bg-[#df9fb2]"
      />

      {/* Clay-style Floating White Pill Navbar */}
      <motion.div
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4"
      >
        <header className="mx-auto flex max-w-6xl items-center justify-between rounded-2xl border border-[#eae7e1] bg-white/95 px-4 py-2.5 shadow-[0_8px_24px_rgba(17,17,17,0.06)] backdrop-blur-md">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="flex items-center"
            >
              <BrandLogo />
            </button>

            <nav className="hidden items-center gap-1 text-sm font-medium text-[#5c5954] md:flex">
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 transition-colors hover:bg-[#f5f3ee] hover:text-[#111111]"
              >
                <Flower2 className="h-3.5 w-3.5" />
                Buket 3D
              </button>
              <button
                type="button"
                onClick={() =>
                  showcaseRef.current?.scrollIntoView({ behavior: "smooth" })
                }
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 transition-colors hover:bg-[#f5f3ee] hover:text-[#111111]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Fitur Kita
              </button>
              <button
                type="button"
                onClick={() =>
                  pinSectionRef.current?.scrollIntoView({ behavior: "smooth" })
                }
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 transition-colors hover:bg-[#f5f3ee] hover:text-[#111111]"
              >
                <Lock className="h-3.5 w-3.5" />
                Keamanan
              </button>
              <Link
                href="/lagu"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#fdf2f5] px-3 py-1.5 font-semibold text-[#9c4c61] transition-colors hover:bg-[#f3c6d3] hover:text-[#111111]"
              >
                <Music2 className="h-3.5 w-3.5" />
                Kirim Lagu
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {/* Render Mode Toggle (ASCII 3D vs Smooth Three.js) */}
            <div className="hidden items-center rounded-xl bg-[#f5f3ee] p-0.5 lg:flex">
              {(
                [
                  { id: "ascii", label: "ASCII 3D" },
                  { id: "smooth", label: "3D Halus" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setRenderMode(m.id)}
                  className="relative rounded-[10px] px-2.5 py-1 text-[11px] font-semibold text-[#5c5954] transition-colors"
                >
                  {renderMode === m.id && (
                    <motion.span
                      layoutId="render-mode-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-[10px] bg-white shadow-xs"
                    />
                  )}
                  <span
                    className={`relative z-10 ${
                      renderMode === m.id ? "text-[#111111]" : ""
                    }`}
                  >
                    {m.label}
                  </span>
                </button>
              ))}
            </div>

            {deviceInfo.hasActiveSession ? (
              <>
                <button
                  type="button"
                  onClick={handleLockSession}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#5c5954] transition-colors hover:bg-[#f5f3ee] hover:text-[#111111] sm:text-sm"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Kunci PIN
                </button>
                <Link
                  href="/"
                  className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm"
                >
                  Buka Ruang Kita
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            ) : deviceInfo.authenticated && deviceInfo.approved ? (
              <>
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  className="rounded-xl px-3 py-2 text-xs font-semibold text-[#5c5954] transition-colors hover:bg-[#f5f3ee] hover:text-[#111111] sm:text-sm"
                >
                  Ganti Akun
                </button>
                <button
                  type="button"
                  onClick={() => setShowFullHomepage(false)}
                  className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Buka dengan PIN
                </button>
              </>
            ) : deviceInfo.authenticated ? (
              <>
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  className="rounded-xl px-3 py-2 text-xs font-semibold text-[#5c5954] transition-colors hover:bg-[#f5f3ee] hover:text-[#111111] sm:text-sm"
                >
                  Keluar Akun
                </button>
                <Link
                  href="/profil"
                  className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm"
                >
                  Profil Akun
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/daftar?tab=login"
                  className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#5c5954] transition-colors hover:bg-[#f5f3ee] hover:text-[#111111] sm:text-sm"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Masuk
                </Link>

                <Link
                  href="/daftar?tab=register"
                  className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Daftar
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </header>
      </motion.div>

      {/* SECTION 1: Unobstructed 280vh Sticky 3D ASCII Lily Bouquet Scroll Stage */}
      <section ref={heroTrackRef} className="relative h-[280vh]">
        <div
          className="sticky top-0 flex h-dvh flex-col justify-end overflow-hidden"
          style={{
            background:
              "radial-gradient(circle at 50% 42%, #FFF9FB 0%, #FDFBF9 52%, #EFF5F0 100%)",
          }}
        >
          {/* Full-screen unobstructed 3D Colorful ASCII Lily Bouquet */}
          <ThreeLilyAsciiHero
            scrollTargetRef={heroTrackRef}
            renderMode={renderMode}
            onProgressChange={handleProgressChange}
          />

          {/* Compact bottom editorial Clay strip (never blocks the blooming bouquet!) */}
          <div
            className="relative z-10 w-full px-4 pb-7 pt-10 sm:px-8 sm:pb-10"
            style={{
              background:
                "linear-gradient(180deg, rgba(239,245,240,0) 0%, rgba(239,245,240,0.82) 55%, rgba(239,245,240,0.98) 100%)",
            }}
          >
            <div className="mx-auto grid max-w-6xl items-end gap-6 md:grid-cols-12">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className="md:col-span-7"
              >
                <span className="mb-3 inline-flex items-center gap-2 rounded-xl border border-[#d6e4d8] bg-white/90 px-3 py-1 text-xs font-semibold text-[#2f573a]">
                  <StagePhaseIcon phase={stage.phase} />
                  <span>
                    Hari {stage.day}/95 · {stage.label}
                  </span>
                  <span className="hidden text-[#8a867f] sm:inline">·</span>
                  <span className="hidden text-[#5c5954] sm:inline">
                    Scroll pelan untuk melihat bunga lily mekar
                  </span>
                </span>

                <h1 className="font-display text-3xl font-bold leading-[1.04] text-[#111111] sm:text-5xl">
                  Ruang kecil untuk
                  <br />
                  tumbuh bersama.
                </h1>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.65,
                  delay: 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="md:col-span-5"
              >
                <p className="text-sm leading-relaxed text-[#39483c] sm:text-base">
                  Buket bunga lily 3D yang tumbuh dari tunas, kuncup, hingga mekar penuh warna seiring alur scroll.
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  {deviceInfo.hasActiveSession ? (
                    <Link
                      href="/"
                      className="clay-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
                    >
                      Buka Ruang Kita
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : deviceInfo.authenticated && deviceInfo.approved ? (
                    <button
                      type="button"
                      onClick={() => setShowFullHomepage(false)}
                      className="clay-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
                    >
                      <KeyRound className="h-4 w-4" />
                      Buka dengan PIN
                    </button>
                  ) : deviceInfo.authenticated ? (
                    <Link
                      href="/profil"
                      className="clay-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
                    >
                      Buka Profil Akun
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <>
                      <Link
                        href="/daftar?tab=register"
                        className="clay-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
                      >
                        Mulai Daftar
                        <ArrowRight className="h-4 w-4" />
                      </Link>

                      <Link
                        href="/daftar?tab=login"
                        className="clay-btn-lily inline-flex items-center gap-1.5 px-5 py-2.5 text-sm"
                      >
                        <LogIn className="h-4 w-4" />
                        Masuk Akun
                      </Link>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      window.scrollBy({
                        top: window.innerHeight * 1.4,
                        behavior: "smooth",
                      })
                    }
                    className="clay-btn-stone inline-flex items-center gap-1.5 px-4 py-2.5 text-xs"
                  >
                    Mekarkan Lily
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Clay-Style Animated Tabbed Showcase */}
      <section
        ref={showcaseRef}
        className="relative z-10 border-t border-[#ece9e2] bg-white/92 px-4 py-24 backdrop-blur-[3px] sm:px-8 sm:py-32"
      >
        <div className="mx-auto max-w-5xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 className="font-display text-3xl font-bold leading-[1.06] text-[#111111] sm:text-5xl">
              Satu ruang pribadi,
              <br />
              semua cerita kita.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm text-[#5c5954] sm:text-base">
              Dirancang hangat, cepat, dan realtime di HP maupun laptop—khusus untuk kita berdua.
            </p>
          </motion.div>

          {/* Animated Sliding Pill Tabs (Framer Motion layoutId) */}
          <div className="mt-9 flex flex-wrap items-center justify-center gap-2">
            {FEATURE_TABS.map((tab) => {
              const active = tab.id === activeTab;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="relative inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors sm:text-sm"
                >
                  {active ? (
                    <motion.span
                      layoutId="homepage-feature-pill"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 30,
                      }}
                      className="absolute inset-0 rounded-xl bg-[#f3c6d3]"
                    />
                  ) : (
                    <span className="absolute inset-0 rounded-xl bg-[#f5f3ee] transition-colors hover:bg-[#eae7df]" />
                  )}
                  <Icon
                    className={`relative z-10 h-3.5 w-3.5 ${
                      active ? "text-[#111111]" : "text-[#6e6a64]"
                    }`}
                  />
                  <span
                    className={`relative z-10 ${
                      active ? "text-[#111111]" : "text-[#5c5954]"
                    }`}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Clay Nested Showcase Tray with AnimatePresence Crossfade */}
          <div
            className={`mt-10 rounded-[28px] border p-4 transition-colors duration-300 sm:p-7 ${currentTab.trayClass}`}
          >
            <div className="grid items-stretch gap-5 md:grid-cols-12">
              <div className="clay-surface flex flex-col justify-between p-6 text-left md:col-span-7 sm:p-8">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentTab.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.24 }}
                  >
                    <span className="inline-block rounded-lg bg-[#f5f3ee] px-2.5 py-1 text-[11px] font-semibold text-[#5c5954]">
                      {currentTab.badge}
                    </span>
                    <h3 className="font-display mt-4 text-2xl font-bold text-[#111111] sm:text-3xl">
                      {currentTab.heading}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#5c5954]">
                      {currentTab.desc}
                    </p>

                    {/* Mini Live Preview Card inside Clay surface */}
                    <div className="mt-6 rounded-2xl border border-[#ece9e2] bg-[#faf9f6] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-display inline-flex items-center gap-1.5 text-sm font-bold text-[#111111]">
                          <currentTab.icon className="h-4 w-4 text-[#9c4c61]" />
                          {currentTab.previewTitle}
                        </p>
                        <span className="rounded-lg bg-[#f3c6d3]/65 px-2.5 py-0.5 text-[11px] font-semibold text-[#111111]">
                          {currentTab.previewPill}
                        </span>
                      </div>
                      <p className="font-mono-code mt-1 text-xs text-[#6e6a64]">
                        {currentTab.previewMeta}
                      </p>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Interactive Pixel Mascot Stage */}
              <div className="clay-surface flex flex-col items-center justify-center p-6 md:col-span-5">
                <div className="flex items-end justify-center gap-8">
                  <InteractiveMascot
                    mode="him"
                    expression="01-happy"
                    size="md"
                    label="Arahkan kursor"
                  />
                  <InteractiveMascot
                    mode="her"
                    expression="02-love"
                    size="md"
                    label="Arahkan kursor"
                  />
                </div>
                <p className="mt-5 text-xs font-medium text-[#7c7871]">
                  Maskot interaktif mengikuti gerak kursor & menyesuaikan siapa yang login
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Secure 2-Layer Access Gate (No unauthenticated cross-account PIN guessing!) */}
      <section
        ref={pinSectionRef}
        className="relative z-10 flex min-h-[75dvh] flex-col items-center justify-center border-t border-[#ece9e2] bg-white/90 px-4 py-24 backdrop-blur-[3px]"
      >
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-xl text-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#eef4ef] px-3 py-1 text-xs font-semibold text-[#2f573a]">
            <Lock className="h-3.5 w-3.5" />
            Privasi & Keamanan Berlapis
          </span>

          <h2 className="font-display mt-4 text-3xl font-bold text-[#111111] sm:text-5xl">
            Khusus kalian berdua,
            <br />
            terkunci per akun & PIN.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#5c5954]">
            Setiap PIN terikat ketat pada akun Google atau Email milikmu sendiri (dienkripsi dengan scrypt) sehingga tidak pernah bisa masuk ke akun lain. Setelah masuk sekali di HP/PWA, cukup masukkan PIN-mu.
          </p>

          <div className="clay-tray mx-auto mt-8 max-w-md">
            <div className="clay-surface space-y-4 px-6 py-7">
              <div className="flex justify-center">
                <InteractiveMascot
                  mode="couple"
                  size="sm"
                  initialBubble="Ruang aman khusus berdua!"
                />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                {deviceInfo.hasActiveSession ? (
                  <Link
                    href="/"
                    className="clay-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
                  >
                    Buka Ruang Kita
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : deviceInfo.authenticated && deviceInfo.approved ? (
                  <button
                    type="button"
                    onClick={() => setShowFullHomepage(false)}
                    className="clay-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
                  >
                    <KeyRound className="h-4 w-4" />
                    Masukkan PIN Akunmu
                  </button>
                ) : deviceInfo.authenticated ? (
                  <Link
                    href="/onboarding"
                    className="clay-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
                  >
                    Lanjut Dashboard Persiapan
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/daftar?tab=login"
                      className="clay-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
                    >
                      <LogIn className="h-4 w-4" />
                      Masuk Akun
                    </Link>
                    <Link
                      href="/daftar?tab=register"
                      className="clay-btn-lily inline-flex items-center gap-2 px-5 py-2.5 text-sm"
                    >
                      <UserPlus className="h-4 w-4" />
                      Daftar Pasangan Baru
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between px-3 pb-1 pt-2.5 text-[11px] font-medium text-[#7b7770]">
              <span>1 Akun = Maksimal 1 Pasangan</span>
              <Link href="/dev" className="font-mono-code hover:text-[#111111]">
                Panel Dev
              </Link>
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
