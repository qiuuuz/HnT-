"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import confetti from "canvas-confetti";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Delete, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { InteractiveMascot } from "@/components/InteractiveMascot";

const MAX_PIN = 6;

export default function CreatePinPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [account, setAccount] = useState<{
    email: string;
    displayName: string;
    role: "him" | "her";
  } | null>(null);

  const [step, setStep] = useState<1 | 2>(1);
  const [firstPin, setFirstPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/auth/device", { cache: "no-store" })
      .then((r) => r.json())
      .then(
        (d: {
          authenticated?: boolean;
          hasActiveSession?: boolean;
          hasPin?: boolean;
          email?: string;
          displayName?: string;
          mascotPreset?: "him" | "her" | "custom";
        }) => {
          if (!d.authenticated) {
            router.replace("/daftar?tab=register");
            return;
          }
          if (d.hasActiveSession) {
            router.replace("/");
            return;
          }
          if (d.hasPin) {
            router.replace("/login");
            return;
          }
          setAccount({
            email: d.email || "",
            displayName: d.displayName || "Kamu",
            role: d.mascotPreset === "her" ? "her" : "him",
          });
          setChecking(false);
        }
      )
      .catch(() => {
        router.replace("/daftar?tab=login");
      });
  }, [router]);

  const activePin = step === 1 ? firstPin : confirmPin;

  const appendDigit = useCallback(
    (digit: string) => {
      if (saving) return;
      setError(null);
      if (step === 1) {
        setFirstPin((prev) => (prev.length < MAX_PIN ? prev + digit : prev));
      } else {
        setConfirmPin((prev) => (prev.length < MAX_PIN ? prev + digit : prev));
      }
    },
    [saving, step]
  );

  const backspace = useCallback(() => {
    if (saving) return;
    setError(null);
    if (step === 1) {
      setFirstPin((prev) => prev.slice(0, -1));
    } else {
      setConfirmPin((prev) => prev.slice(0, -1));
    }
  }, [saving, step]);

  const handleContinue = useCallback(async () => {
    if (saving) return;
    if (step === 1) {
      if (firstPin.length !== 6) {
        setError("PIN wajib 6 digit angka ya.");
        setShakeKey((k) => k + 1);
        return;
      }
      setError(null);
      setConfirmPin("");
      setStep(2);
      return;
    }

    if (confirmPin !== firstPin) {
      setError("Konfirmasi PIN belum cocok. Ulangi PIN yang sama ya.");
      setConfirmPin("");
      setShakeKey((k) => k + 1);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/pin-setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: firstPin, confirmPin }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Gagal menyimpan PIN.");
        setSaving(false);
        return;
      }

      confetti({
        particleCount: 55,
        spread: 70,
        origin: { y: 0.6 },
        colors: ["#F6C4D7", "#181617", "#8FA893"],
      });

      router.replace("/");
      router.refresh();
    } catch {
      setError("Koneksi terganggu, coba lagi ya.");
      setSaving(false);
    }
  }, [confirmPin, firstPin, router, saving, step]);

  useEffect(() => {
    if (checking) return;
    function onKeyDown(e: KeyboardEvent) {
      if (/^[0-9]$/.test(e.key)) {
        appendDigit(e.key);
      } else if (e.key === "Backspace") {
        backspace();
      } else if (e.key === "Enter" && activePin.length === 6) {
        handleContinue();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePin.length, appendDigit, backspace, checking, handleContinue]);

  async function handleSwitchAccount() {
    await fetch("/api/auth/device", { method: "DELETE" });
    router.replace("/daftar?tab=login");
  }

  if (checking || !account) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#FBF9F7] text-xs font-medium text-[#7c7772]">
        Menyiapkan akunmu...
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FBF9F7] px-4 py-10 text-[#181617]">
      <div className="w-full max-w-sm text-center">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/login">
            <BrandLogo compact />
          </Link>
          <span className="pill-white inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] font-semibold text-[#2f573a]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Langkah {step} / 2
          </span>
        </div>

        <h1 className="font-display text-3xl font-bold text-[#181617]">
          {step === 1 ? "Buat PIN Pribadimu" : "Ulangi PIN Sekali Lagi"}
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[#5f5b58]">
          {step === 1
            ? `Halo ${account.displayName}! Pilih 6 digit angka untuk mengunci ruangmu.`
            : "Masukkan 6 digit PIN yang sama untuk memastikan tidak salah ketik."}
        </p>

        <motion.div
          key={`${step}-${shakeKey}`}
          animate={shakeKey > 0 ? { x: [0, -10, 10, -7, 7, 0] } : { x: 0 }}
          transition={{ duration: 0.35 }}
          className="clay-surface mt-6 px-6 py-7"
        >
          <div className="mb-2 flex justify-center">
            <InteractiveMascot
              mode={account.role}
              expression={error ? "06-sad" : step === 2 ? "02-love" : "01-happy"}
              size="sm"
            />
          </div>

          <p className="text-[11px] font-medium text-[#8a857f]">
            {account.email}
          </p>

          {/* 6 Fixed PIN Dots */}
          <div className="my-5 flex items-center justify-center gap-3">
            {Array.from({ length: MAX_PIN }).map((_, i) => {
              const filled = i < activePin.length;
              return (
                <motion.span
                  key={i}
                  animate={filled ? { scale: [1, 1.3, 1] } : { scale: 1 }}
                  className={`h-3.5 w-3.5 rounded-full transition-colors ${
                    filled
                      ? "bg-[#24141b]"
                      : "bg-[#efeae4] shadow-inner"
                  }`}
                />
              );
            })}
          </div>

          {error && (
            <p className="pill-well-lily mb-4 px-3.5 py-2 text-xs font-semibold text-[#a1465c]">
              {error}
            </p>
          )}

          {/* Soft Tactile Capsule Keypad */}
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
              disabled={activePin.length !== 6 || saving}
              onClick={handleContinue}
              aria-label={step === 1 ? "Lanjut konfirmasi PIN" : "Simpan PIN"}
              className="pill-lily flex h-13 items-center justify-center text-sm disabled:opacity-40"
            >
              {saving ? (
                "..."
              ) : step === 1 ? (
                <ArrowRight className="h-4 w-4" />
              ) : (
                <Check className="h-4 w-4" />
              )}
            </motion.button>
          </div>

          {step === 2 && (
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setFirstPin("");
                setConfirmPin("");
                setError(null);
              }}
              className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#7c7772] hover:text-[#181617]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Ganti angka PIN
            </button>
          )}
        </motion.div>

        <div className="mt-4 flex items-center justify-between px-2 text-xs font-medium text-[#7c7772]">
          <Link href="/login" className="hover:text-[#181617]">
            Lihat Homepage
          </Link>
          <button
            type="button"
            onClick={handleSwitchAccount}
            className="hover:text-[#181617]"
          >
            Ganti Akun
          </button>
        </div>
      </div>
    </div>
  );
}
