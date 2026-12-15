"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  LogIn,
  Mail,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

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
          approved?: boolean;
          hasActiveSession?: boolean;
        }) => {
          if (d.hasActiveSession) {
            router.replace("/");
          } else if (d.authenticated && d.approved) {
            router.replace("/login");
          } else if (d.authenticated) {
            router.replace("/profil");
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
    "register" | "google" | null
  >(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitAccount(
    mode: "register" | "login" | "google",
    confirmedGender = false
  ) {
    if (busy) return;
    setError(null);

    const targetEmail = email.trim();
    if (!targetEmail) {
      setError("Masukkan alamat email Google-mu dulu di kolom Email.");
      return;
    }

    // Require explicit gender choice + confirmation when registering
    if (authTab === "register" && (mode === "register" || mode === "google")) {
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
      router.push(data.redirectTo || "/profil");
    } catch {
      setError("Koneksi terganggu, coba lagi ya.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FAF9F6] px-4 py-10 text-[#111111]">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md"
      >
        <div className="flex items-center justify-between gap-3">
          <Link href="/login">
            <BrandLogo compact />
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#f5f3ee] px-3.5 py-2 text-xs font-semibold text-[#5c5954] hover:text-[#111111]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Homepage
          </Link>
        </div>

        <div className="mt-6">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#eef4ef] px-3 py-1 text-xs font-semibold text-[#2f573a]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Google atau Email & Password
          </span>
          <h1 className="font-display mt-3 text-3xl font-bold text-[#111111]">
            {authTab === "register" ? "Buat Akun Baru" : "Masuk ke Akunmu"}
          </h1>
          <p className="mt-1.5 text-sm text-[#5c5954]">
            Setelah masuk, semua pengaturan maskot, QRIS otomatis, hash pasangan, password, dan PIN tersedia di halaman Profil.
          </p>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setAuthTab("register");
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              authTab === "register"
                ? "bg-[#f3c6d3] text-[#111111]"
                : "bg-[#f5f3ee] text-[#5c5954]"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Daftar Baru
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab("login");
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              authTab === "login"
                ? "bg-[#f3c6d3] text-[#111111]"
                : "bg-[#f5f3ee] text-[#5c5954]"
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            Masuk Akun
          </button>
        </div>

        <div className="clay-tray mt-4">
          <div className="clay-surface space-y-4 p-6">
            {/* Google Sign-In Button */}
            <button
              type="button"
              disabled={busy}
              onClick={() => submitAccount("google")}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-4 py-3 text-sm font-semibold text-[#111111] transition-colors hover:bg-[#f3f1ec]"
            >
              <Mail className="h-4 w-4" />
              Lanjutkan dengan Google
            </button>

            <div className="flex items-center gap-3 text-[11px] font-medium text-[#8a867f]">
              <span className="h-px flex-1 bg-[#ece9e2]" />
              <span>atau dengan email</span>
              <span className="h-px flex-1 bg-[#ece9e2]" />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitAccount(authTab);
              }}
              className="space-y-3.5"
            >
              {authTab === "register" && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#3f3d39]">
                      Nama Panggilan
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Nama panggilanmu"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-4 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#3f3d39]">
                      Pilih Gender (Permanen · Tidak Bisa Diubah)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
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
                          className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                            gender === g.id
                              ? "border-[#111111] bg-[#f3c6d3] text-[#111111]"
                              : "border-[#e5e2dc] bg-[#faf9f6] text-[#5c5954] hover:text-[#111111]"
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1 text-[11px] text-[#7a7670]">
                      Hanya dapat memilih satu gender. Setelah dikonfirmasi, gender tidak bisa diubah lagi.
                    </p>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3f3d39]">
                  Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="kamu@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-4 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3f3d39]">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Minimal 8 karakter"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-4 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>

              {error && (
                <p className="rounded-xl bg-[#fdf2f5] px-3 py-2 text-xs font-semibold text-[#a1465c]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="clay-btn-primary inline-flex w-full items-center justify-center gap-2 py-3 text-sm disabled:opacity-45"
              >
                {busy
                  ? "Memproses..."
                  : authTab === "register"
                    ? "Daftar & Buka Profil"
                    : "Masuk ke Akun"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </motion.div>

      {/* Permanent Gender Confirmation Modal */}
      {pendingConfirmMode && gender && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 backdrop-blur-[2px]">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="clay-tray w-full max-w-sm"
          >
            <div className="clay-surface space-y-4 p-6 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#fdf2f5] px-3 py-1 text-xs font-semibold text-[#a1465c]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Konfirmasi Gender Permanen
              </span>
              <h2 className="font-display text-xl font-bold text-[#111111]">
                Yakin mendaftar sebagai{" "}
                {gender === "female" ? "Perempuan" : "Laki-laki"}?
              </h2>
              <p className="text-xs leading-relaxed text-[#5c5954]">
                Gender ini bersifat <strong>permanen</strong> dan tidak dapat diubah setelah akun dibuat. Pasangan hanya bisa terhubung antara Laki-laki dan Perempuan.
              </p>
              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPendingConfirmMode(null)}
                  className="clay-btn-stone py-2.5 text-xs"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => submitAccount(pendingConfirmMode, true)}
                  className="clay-btn-primary py-2.5 text-xs"
                >
                  {busy ? "Memproses..." : "Ya, Konfirmasi"}
                </button>
              </div>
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
