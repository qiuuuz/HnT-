"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import confetti from "canvas-confetti";
import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import {
  ArrowRight,
  BookHeart,
  Compass,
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
import { NavbarDropdown } from "@/components/NavbarDropdown";
import { ThreeLilyAsciiHero } from "@/components/ThreeLilyAsciiHero";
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
      // Security guard: /login ONLY verifies an existing PIN via /api/auth/login.
      // New PIN creation MUST happen on /buat-pin with 2-step confirmation!
      if (!deviceInfo.hasPin) {
        router.replace("/buat-pin");
        return;
      }
      setSubmitting(true);
      setError(null);
      try {
        const res = await fetch("/api/auth/login", {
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
          colors: ["#F6C4D7", "#181617", "#8FA893", "#FBE4EA"],
        });

        router.replace("/");
        router.refresh();
      } catch {
        setError("Koneksi terganggu, coba lagi ya.");
        setSubmitting(false);
      }
    },
    [deviceInfo.hasPin, router, submitting]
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
    deviceInfo.authenticated &&
    deviceInfo.hasPin === true &&
    !deviceInfo.hasActiveSession &&
    !showFullHomepage;

  useEffect(() => {
    if (!isPinScreenVisible) return;
    function onKeyDown(e: KeyboardEvent) {
      if (/^[0-9]$/.test(e.key)) {
        appendDigit(e.key);
      } else if (e.key === "Backspace") {
        backspace();
      } else if (e.key === "Enter" && pin.length === 6) {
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

  // Returning Web / PWA / WebAPK user WITH an existing PIN -> PIN-Only Unlock Screen
  if (isPinScreenVisible) {
    const roleMode = deviceInfo.mascotPreset === "her" ? "her" : "him";

    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FBF9F7] px-4 py-10 text-[#181617]">
        <div className="w-full max-w-sm text-center">
          <span className="pill-white inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-[#2f573a]">
            <Lock className="h-3.5 w-3.5" />
            {deviceInfo.email}
          </span>

          <h1 className="font-display mt-4 text-3xl font-bold text-[#181617]">
            Hai {deviceInfo.displayName || "Kamu"}!
          </h1>
          <p className="mt-1.5 text-xs text-[#5f5b58]">
            Masukkan PIN pribadimu untuk membuka ruangmu.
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
                {Array.from({ length: MAX_PIN }).map((_, i) => {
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

              <div className="mx-auto grid max-w-[252px] grid-cols-3 gap-3">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                  <motion.button
                    key={digit}
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    onClick={() => appendDigit(digit)}
                    className="pill-white font-display flex h-13 items-center justify-center text-lg font-bold"
                  >
                    {digit}
                  </motion.button>
                ))}

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.93 }}
                  onClick={backspace}
                  aria-label="Hapus satu angka"
                  className="pill-white flex h-13 items-center justify-center text-[#5f5b58]"
                >
                  <Delete className="h-4 w-4" />
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.93 }}
                  onClick={() => appendDigit("0")}
                  className="pill-white font-display flex h-13 items-center justify-center text-lg font-bold"
                >
                  0
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.93 }}
                  disabled={pin.length !== 6 || submitting}
                  onClick={() => submitPin(pin)}
                  className="pill-lily flex h-13 items-center justify-center text-sm disabled:opacity-40"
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

      {/* Soft Floating Capsule Navbar */}
      <motion.div
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="fixed inset-x-0 top-0 z-40 px-4 pt-4 sm:px-6 sm:pt-5"
      >
        <header className="mx-auto flex max-w-5xl items-center justify-between rounded-full border border-[#efeae4] bg-white/90 px-4 py-2.5 shadow-[0_12px_32px_rgba(24,22,23,0.06)] backdrop-blur-md sm:px-5">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="flex items-center pl-1"
            >
              <BrandLogo />
            </button>

            <nav className="hidden items-center gap-1.5 md:flex">
              <NavbarDropdown
                label="Jelajah"
                icon={Compass}
                items={[
                  {
                    id: "buket",
                    label: "Buket Lily ASCII",
                    description: "Lihat bunga lily tumbuh & mekar",
                    icon: Flower2,
                    tone: "lily",
                    onClick: () =>
                      window.scrollTo({ top: 0, behavior: "smooth" }),
                  },
                  {
                    id: "fitur",
                    label: "Fitur Ruang",
                    description: "Counter, catatan, galeri & sinyal kangen",
                    icon: Sparkles,
                    tone: "default",
                    onClick: () =>
                      showcaseRef.current?.scrollIntoView({
                        behavior: "smooth",
                      }),
                  },
                  {
                    id: "keamanan",
                    label: "Privasi & PIN",
                    description: "Terkunci aman per akun & pasangan",
                    icon: Lock,
                    tone: "sage",
                    onClick: () =>
                      pinSectionRef.current?.scrollIntoView({
                        behavior: "smooth",
                      }),
                  },
                ]}
              />

              <Link
                href="/lagu"
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-[#9c4c61] transition-colors hover:bg-[#fdf3f7]"
              >
                <Music2 className="h-3.5 w-3.5" />
                Kirim Lagu
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {deviceInfo.hasActiveSession ? (
              <>
                <button
                  type="button"
                  onClick={handleLockSession}
                  className="pill-white inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Kunci
                </button>
                <Link
                  href="/"
                  className="pill-lily inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm"
                >
                  Masuk Ruang
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            ) : deviceInfo.authenticated && deviceInfo.hasPin ? (
              <>
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  className="pill-white px-4 py-2 text-xs sm:text-sm"
                >
                  Ganti Akun
                </button>
                <button
                  type="button"
                  onClick={() => setShowFullHomepage(false)}
                  className="pill-lily inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Buka PIN
                </button>
              </>
            ) : deviceInfo.authenticated ? (
              <>
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  className="pill-white px-4 py-2 text-xs sm:text-sm"
                >
                  Keluar
                </button>
                <Link
                  href="/buat-pin"
                  className="pill-lily inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Buat PIN
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/daftar?tab=login"
                  className="pill-white inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm"
                >
                  Masuk
                </Link>

                <Link
                  href="/daftar?tab=register"
                  className="pill-lily inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm"
                >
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
          {/* Full-screen unobstructed Colorful ASCII Lily Bouquet */}
          <ThreeLilyAsciiHero
            scrollTargetRef={heroTrackRef}
            onProgressChange={handleProgressChange}
          />

          {/* Airy bottom hero strip — clear headline & 2 tactile capsule buttons */}
          <div
            className="relative z-10 w-full px-5 pb-9 pt-12 sm:px-8 sm:pb-12"
            style={{
              background:
                "linear-gradient(180deg, rgba(239,245,240,0) 0%, rgba(251,249,247,0.86) 55%, rgba(251,249,247,0.98) 100%)",
            }}
          >
            <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-6 md:flex-row md:items-end">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              >
                <span className="pill-white mb-4 inline-flex items-center gap-2 px-4 py-1.5 text-xs text-[#2f573a]">
                  <StagePhaseIcon phase={stage.phase} />
                  <span>
                    Hari {stage.day}/95 · {stage.label}
                  </span>
                </span>

                <h1 className="font-display text-3xl font-bold leading-[1.08] text-[#181617] sm:text-5xl">
                  Ruang hangat untuk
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
                className="flex flex-col items-start gap-4 md:items-end"
              >
                <p className="max-w-sm text-sm leading-relaxed text-[#5f5b58] md:text-right">
                  Scroll pelan untuk melihat bunga lily mekar, lalu masuk ke ruang pribadimu atau berdua.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  {deviceInfo.hasActiveSession ? (
                    <Link
                      href="/"
                      className="pill-lily inline-flex items-center gap-2 px-6 py-3 text-sm"
                    >
                      Buka Ruang Kita
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : deviceInfo.authenticated && deviceInfo.hasPin ? (
                    <button
                      type="button"
                      onClick={() => setShowFullHomepage(false)}
                      className="pill-lily inline-flex items-center gap-2 px-6 py-3 text-sm"
                    >
                      <KeyRound className="h-4 w-4" />
                      Buka dengan PIN
                    </button>
                  ) : deviceInfo.authenticated ? (
                    <Link
                      href="/buat-pin"
                      className="pill-lily inline-flex items-center gap-2 px-6 py-3 text-sm"
                    >
                      <KeyRound className="h-4 w-4" />
                      Buat PIN Dulu
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <>
                      <Link
                        href="/daftar?tab=register"
                        className="pill-lily inline-flex items-center gap-2 px-6 py-3 text-sm"
                      >
                        Mulai Sekarang
                        <ArrowRight className="h-4 w-4" />
                      </Link>

                      <Link
                        href="/daftar?tab=login"
                        className="pill-white inline-flex items-center gap-2 px-6 py-3 text-sm"
                      >
                        <LogIn className="h-4 w-4" />
                        Masuk
                      </Link>
                    </>
                  )}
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
            <h2 className="font-display text-3xl font-bold leading-[1.08] text-[#181617] sm:text-5xl">
              Satu ruang hangat,
              <br />
              sendiri atau berdua.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm text-[#5f5b58] sm:text-base">
              Langsung pakai untuk catatan, galeri, wardrobe, & kirim lagu publik—lalu hubungkan dengan pasangan kapan saja siap.
            </p>
          </motion.div>

          {/* Silky Shared-Track Sliding Pill Tabs (Zero overlap / zero clipping!) */}
          <div className="mt-10 flex justify-center">
            <div className="pill-well inline-flex flex-wrap items-center justify-center gap-1 rounded-full p-1.5">
              {FEATURE_TABS.map((tab) => {
                const active = tab.id === activeTab;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className="relative inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold transition-colors duration-200 sm:text-sm"
                  >
                    {active && (
                      <motion.span
                        layoutId="homepage-feature-pill"
                        transition={{
                          type: "spring",
                          stiffness: 350,
                          damping: 31,
                          mass: 0.72,
                        }}
                        className="pill-lily-indicator absolute inset-0 z-0"
                      />
                    )}
                    <Icon
                      className={`relative z-10 h-3.5 w-3.5 transition-colors duration-200 ${
                        active ? "text-[#24141b]" : "text-[#7a7570]"
                      }`}
                    />
                    <span
                      className={`relative z-10 transition-colors duration-200 ${
                        active
                          ? "text-[#24141b]"
                          : "text-[#5f5b58] hover:text-[#181617]"
                      }`}
                    >
                      {tab.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Single Airy Showcase Card */}
          <div className="clay-surface mt-10 grid items-center gap-8 p-7 text-left md:grid-cols-12 sm:p-11">
            <div className="md:col-span-7">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentTab.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24 }}
                >
                  <span className="pill-well-lily inline-block px-3.5 py-1 text-[11px] font-semibold text-[#9c4c61]">
                    {currentTab.badge}
                  </span>
                  <h3 className="font-display mt-4 text-2xl font-bold text-[#181617] sm:text-3xl">
                    {currentTab.heading}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#5f5b58] sm:text-base">
                    {currentTab.desc}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Interactive Pixel Mascot Stage */}
            <div className="pill-well flex flex-col items-center justify-center p-7 md:col-span-5">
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
              <p className="mt-5 text-center text-xs font-medium text-[#7c7871]">
                Arahkan kursor ke karakter untuk berinteraksi
              </p>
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

          <h2 className="font-display mt-4 text-3xl font-bold text-[#181617] sm:text-5xl">
            Aman & privat,
            <br />
            terkunci per akun & PIN.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#5f5b58]">
            Setiap PIN terenkripsi ketat per akun sehingga tidak bisa masuk ke akun lain. Setelah masuk sekali di HP atau PWA, cukup ketik PIN-mu.
          </p>

          <div className="clay-tray mx-auto mt-8 max-w-md">
            <div className="clay-surface space-y-5 px-6 py-8">
              <div className="flex justify-center">
                <InteractiveMascot
                  mode="couple"
                  size="sm"
                  initialBubble="Ruang aman & nyaman buatmu!"
                />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                {deviceInfo.hasActiveSession ? (
                  <Link
                    href="/"
                    className="pill-lily inline-flex items-center gap-2 px-6 py-3 text-sm"
                  >
                    Masuk ke Ruangmu
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : deviceInfo.authenticated && deviceInfo.hasPin ? (
                  <button
                    type="button"
                    onClick={() => setShowFullHomepage(false)}
                    className="pill-lily inline-flex items-center gap-2 px-6 py-3 text-sm"
                  >
                    <KeyRound className="h-4 w-4" />
                    Masukkan PIN Akunmu
                  </button>
                ) : deviceInfo.authenticated ? (
                  <Link
                    href="/buat-pin"
                    className="pill-lily inline-flex items-center gap-2 px-6 py-3 text-sm"
                  >
                    <KeyRound className="h-4 w-4" />
                    Buat PIN Dulu
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/daftar?tab=register"
                      className="pill-lily inline-flex items-center gap-2 px-6 py-3 text-sm"
                    >
                      <UserPlus className="h-4 w-4" />
                      Daftar Gratis
                    </Link>
                    <Link
                      href="/daftar?tab=login"
                      className="pill-white inline-flex items-center gap-2 px-6 py-3 text-sm"
                    >
                      <LogIn className="h-4 w-4" />
                      Masuk Akun
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between px-4 pb-1 pt-3 text-[11px] font-medium text-[#7b7770]">
              <span>Mode Solo · Bisa Connect 1-on-1 Kapan Saja</span>
              <Link href="/dev" className="font-mono-code hover:text-[#181617]">
                Panel Dev
              </Link>
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
