"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  LogIn,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

function GoogleIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.57.38-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76z"
      />
    </svg>
  );
}

const OAUTH_ERROR_TEXT: Record<string, string> = {
  not_configured:
    "Google OAuth belum dikonfigurasi. Isi GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di file .env.local dulu ya.",
  cancelled: "Login dengan Google dibatalkan.",
  unverified_email: "Email Google kamu belum terverifikasi.",
  invalid_state: "Sesi login Google kedaluwarsa. Coba klik Lanjutkan dengan Google lagi.",
  token_exchange: "Gagal menukar token Google. Periksa Redirect URI & kredensial OAuth di .env.local.",
  userinfo: "Gagal mengambil profil dari Google. Coba lagi ya.",
  network: "Koneksi ke Google sedang terganggu. Coba lagi sebentar ya.",
};

function DaftarContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "login" ? "login" : "register";
  const [authTab, setAuthTab] = useState<"register" | "login">(initialTab);

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "login" || t === "register") setAuthTab(t);
  }, [searchParams]);

  // If user is already logged in on this device, redirect immediately (never show Register/Login again!)
  useEffect(() => {
    fetch("/api/auth/device", { cache: "no-store" })
      .then((r) => r.json())
      .then(
        (d: {
          authenticated?: boolean;
          hasPin?: boolean;
          hasActiveSession?: boolean;
        }) => {
          if (d.hasActiveSession) {
            router.replace("/");
          } else if (d.authenticated && d.hasPin) {
            router.replace("/login");
          } else if (d.authenticated) {
            router.replace("/buat-pin");
          }
        }
      )
      .catch(() => {});
  }, [router]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [gender, setGender] = useState<"male" | "female" | null>(null);
  const [pendingConfirmMode, setPendingConfirmMode] = useState<
    "register" | "google_oauth" | null
  >(null);
  const [oauthPending, setOauthPending] = useState<{
    email: string;
    name: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Detect Google OAuth callback (?oauth=1 or ?oauth_error=...)
  useEffect(() => {
    const oauthErr = searchParams.get("oauth_error");
    if (oauthErr) {
      setError(
        OAUTH_ERROR_TEXT[oauthErr] ||
          "Gagal masuk dengan Google. Coba lagi ya."
      );
    }
    if (searchParams.get("oauth") === "1") {
      fetch("/api/auth/google/pending", { cache: "no-store" })
        .then((r) => r.json())
        .then((d: { pending?: { email: string; name: string } | null }) => {
          if (d.pending) {
            setOauthPending(d.pending);
            setName(d.pending.name || "");
            setEmail(d.pending.email);
            setAuthTab("register");
          }
        })
        .catch(() => {});
    }
  }, [searchParams]);

  function startGoogleOAuth() {
    if (busy) return;
    setBusy(true);
    setError(null);
    window.location.href = "/api/auth/google";
  }

  async function completeGoogleOAuth(confirmedGender = false) {
    if (busy || !oauthPending) return;
    setError(null);
    if (!gender) {
      setError("Pilih gender (Laki-laki atau Perempuan) terlebih dahulu.");
      return;
    }
    if (!confirmedGender) {
      setPendingConfirmMode("google_oauth");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/google/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || oauthPending.name,
          gender,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "Gagal menyelesaikan pendaftaran Google.");
        setPendingConfirmMode(null);
        return;
      }
      setPendingConfirmMode(null);
      router.push(data.redirectTo || "/buat-pin");
    } catch {
      setError("Koneksi terganggu, coba lagi ya.");
    } finally {
      setBusy(false);
    }
  }

  async function submitAccount(
    mode: "register" | "login",
    confirmedGender = false
  ) {
    if (busy) return;
    setError(null);

    const targetEmail = email.trim();
    if (!targetEmail) {
      setError("Masukkan alamat email-mu dulu di kolom Email.");
      return;
    }

    // Require explicit gender choice + confirmation when registering
    if (authTab === "register" && mode === "register") {
      if (!gender) {
        setError("Pilih gender (Laki-laki atau Perempuan) terlebih dahulu.");
        return;
      }
      if (!confirmedGender) {
        setPendingConfirmMode(mode);
        return;
      }
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          email: targetEmail,
          password,
          name,
          gender: gender || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "Gagal memproses akun.");
        setPendingConfirmMode(null);
        return;
      }
      setPendingConfirmMode(null);
      router.push(data.redirectTo || "/buat-pin");
    } catch {
      setError("Koneksi terganggu, coba lagi ya.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FBF9F7] px-4 py-8 text-[#181617] sm:px-6 sm:py-12">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto w-full max-w-[420px]"
      >
        {/* Top bar aligned symmetrically to card edges */}
        <div className="flex items-center justify-between gap-3">
          <Link href="/login">
            <BrandLogo compact />
          </Link>
          <Link
            href="/login"
            className="pill-white inline-flex items-center gap-1.5 px-4 py-2 text-xs text-[#5f5b58]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Beranda
          </Link>
        </div>

        {/* Centered symmetrical heading */}
        <div className="mt-7 text-center">
          <span className="pill-well-lily inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-[#9c4c61]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Mode Solo & Pasangan
          </span>
          <h1 className="font-display mt-3.5 text-2xl font-bold text-[#181617] sm:text-3xl">
            {authTab === "register" ? "Buat Akun Baru" : "Masuk ke Akunmu"}
          </h1>
          <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-[#5f5b58] sm:max-w-sm sm:text-sm">
            Langsung pakai sendiri untuk catatan, galeri, & wardrobe—atau hubungkan pasangan kapan saja.
          </p>
        </div>

        {/* Symmetrical 50/50 Segmented Capsule Switch */}
        <div className="pill-well mt-6 grid grid-cols-2 gap-1 rounded-full p-1.5">
          {(
            [
              { id: "register", label: "Daftar Baru", icon: UserPlus },
              { id: "login", label: "Masuk Akun", icon: LogIn },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = authTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setAuthTab(tab.id);
                  setError(null);
                }}
                className="relative flex items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-semibold transition-colors duration-200"
              >
                {active && (
                  <motion.span
                    layoutId="daftar-auth-tab"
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

        {/* Symmetrical Main Auth Card */}
        {oauthPending ? (
          <div className="clay-surface mt-6 space-y-5 p-6 sm:p-7">
            <div className="pill-well-lily flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#7a354a]">
              <GoogleIcon className="h-4 w-4" />
              <span className="truncate">{oauthPending.email}</span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                completeGoogleOAuth(false);
              }}
              className="space-y-4"
            >
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#4a4642]">
                  Nama Panggilan
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nama panggilanmu"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-2xl border border-[#ece7e1] bg-[#faf8f6] px-4 py-3 text-base text-[#181617] placeholder:text-[#a29c96] focus:border-[#d9a4b8] focus:bg-white focus:outline-none sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#4a4642]">
                  Pilih Gender (Permanen)
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      { id: "male", label: "Laki-laki" },
                      { id: "female", label: "Perempuan" },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setGender(g.id);
                        setError(null);
                      }}
                      className={`py-2.5 text-xs ${
                        gender === g.id
                          ? "pill-lily"
                          : "pill-white text-[#5f5b58]"
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-center text-[11px] text-[#8a857f]">
                  Satu langkah terakhir sebelum membuat PIN 6 digit pribadimu.
                </p>
              </div>

              {error && (
                <p className="pill-well-lily px-4 py-2.5 text-center text-xs font-semibold text-[#a1465c]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="pill-lily inline-flex w-full items-center justify-center gap-2 py-3.5 text-sm disabled:opacity-45"
              >
                {busy ? "Memproses..." : "Lanjut Buat PIN"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        ) : (
        <div className="clay-surface mt-5 space-y-5 p-6 sm:p-7">
          {/* Real Google OAuth 2.0 Sign-In Capsule Button */}
          <button
            type="button"
            disabled={busy}
            onClick={startGoogleOAuth}
            className="pill-white flex w-full items-center justify-center gap-2.5 px-5 py-3 text-sm disabled:opacity-45"
          >
            <GoogleIcon className="h-4 w-4" />
            Lanjutkan dengan Google
          </button>

          <div className="flex items-center gap-3 text-[11px] font-medium text-[#8a867f]">
            <span className="h-px flex-1 bg-[#efeae4]" />
            <span>atau dengan email</span>
            <span className="h-px flex-1 bg-[#efeae4]" />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitAccount(authTab);
            }}
            className="space-y-4"
          >
            {authTab === "register" && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#4a4642]">
                    Nama Panggilan
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nama panggilanmu"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-2xl border border-[#ece7e1] bg-[#faf8f6] px-4 py-3 text-base text-[#181617] placeholder:text-[#a29c96] focus:border-[#d9a4b8] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#4a4642]">
                    Pilih Gender (Permanen)
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        { id: "male", label: "Laki-laki" },
                        { id: "female", label: "Perempuan" },
                      ] as const
                    ).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          setGender(g.id);
                          setError(null);
                        }}
                        className={`py-2.5 text-xs ${
                          gender === g.id
                            ? "pill-lily"
                            : "pill-white text-[#5f5b58]"
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-center text-[11px] text-[#8a857f]">
                    Setelah dikonfirmasi, gender bersifat permanen.
                  </p>
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#4a4642]">
                Email
              </label>
              <input
                type="email"
                required
                placeholder="kamu@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-2xl border border-[#ece7e1] bg-[#faf8f6] px-4 py-3 text-base text-[#181617] placeholder:text-[#a29c96] focus:border-[#d9a4b8] focus:bg-white focus:outline-none sm:text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#4a4642]">
                Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                placeholder="Minimal 8 karakter"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-2xl border border-[#ece7e1] bg-[#faf8f6] px-4 py-3 text-base text-[#181617] placeholder:text-[#a29c96] focus:border-[#d9a4b8] focus:bg-white focus:outline-none sm:text-sm"
              />
            </div>

            {error && (
              <p className="pill-well-lily px-4 py-2.5 text-center text-xs font-semibold text-[#a1465c]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="pill-lily inline-flex w-full items-center justify-center gap-2 py-3.5 text-sm disabled:opacity-45"
            >
              {busy
                ? "Memproses..."
                : authTab === "register"
                  ? "Daftar & Buat PIN"
                  : "Masuk ke Akun"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
        )}
      </motion.div>

      {/* Permanent Gender Confirmation Modal */}
      {pendingConfirmMode && gender && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 backdrop-blur-[2px]">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="clay-surface w-full max-w-sm space-y-4 p-6 text-center sm:p-7"
          >
            <span className="pill-well-lily inline-flex items-center gap-1.5 px-3.5 py-1 text-xs font-semibold text-[#a1465c]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Konfirmasi Gender Permanen
            </span>
            <h2 className="font-display text-xl font-bold text-[#181617]">
              Yakin mendaftar sebagai{" "}
              {gender === "female" ? "Perempuan" : "Laki-laki"}?
            </h2>
            <p className="text-xs leading-relaxed text-[#5f5b58]">
              Gender ini bersifat <strong>permanen</strong> dan tidak dapat diubah setelah akun dibuat. Pasangan hanya bisa terhubung antara Laki-laki dan Perempuan.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingConfirmMode(null)}
                className="pill-white py-2.5 text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  pendingConfirmMode === "google_oauth"
                    ? completeGoogleOAuth(true)
                    : submitAccount(pendingConfirmMode, true)
                }
                className="pill-lily py-2.5 text-xs"
              >
                {busy ? "Memproses..." : "Ya, Konfirmasi"}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

export default function DaftarPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#FAF9F6] text-xs text-[#6e6a64]">
          Memuat...
        </div>
      }
    >
      <DaftarContent />
    </Suspense>
  );
}
