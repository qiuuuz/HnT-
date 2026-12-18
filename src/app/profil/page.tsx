"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarHeart,
  Check,
  CheckCircle2,
  Copy,
  HeartHandshake,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  Shirt,
  UserRound,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { LayeredAvatar } from "@/components/LayeredAvatar";
import { WardrobeStudio } from "@/components/WardrobeStudio";
import type { EquippedOutfit } from "@/lib/wardrobe";

interface ProfileData {
  email: string;
  name: string;
  gender: "male" | "female";
  provider: "email" | "google";
  hasPassword: boolean;
  approved: boolean;
  hasActiveSession: boolean;
  hasPin: boolean;
  paired: boolean;
  pairId: string | null;
  relationshipStartDate?: string;
  partnerName: string | null;
  partnerGender: "male" | "female" | null;
  pendingPairHash: string | null;
}

type SettingsSection = "profile" | "wardrobe" | "security" | "pair";

export default function UserProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [section, setSection] = useState<SettingsSection>("wardrobe");
  const [avatarMode, setAvatarMode] = useState<"original" | "wardrobe">(
    "original"
  );
  const [equippedOutfit, setEquippedOutfit] = useState<EquippedOutfit | null>(
    null
  );

  // Profile & Security states
  const [nameInput, setNameInput] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [pinConfirmInput, setPinConfirmInput] = useState("");

  // Pair Hash & Start Date states
  const [pairMode, setPairMode] = useState<"create" | "redeem">("create");
  const [redeemInput, setRedeemInput] = useState("");
  const [startDateInput, setStartDateInput] = useState("");
  const [copied, setCopied] = useState(false);

  // Feedback states
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    try {
      const [profileRes, wardrobeRes] = await Promise.all([
        fetch("/api/profile", { cache: "no-store" }),
        fetch("/api/wardrobe", { cache: "no-store" }),
      ]);
      if (profileRes.status === 401) {
        router.replace("/daftar?tab=login");
        return;
      }
      if (profileRes.ok) {
        const data = (await profileRes.json()) as ProfileData;
        if (!data.hasPin) {
          router.replace("/buat-pin");
          return;
        }
        setProfile(data);
        setNameInput(data.name || "");
        if (data.relationshipStartDate) {
          setStartDateInput(data.relationshipStartDate);
        }
      }
      if (wardrobeRes.ok) {
        const w = (await wardrobeRes.json()) as {
          wardrobe?: {
            avatarMode?: "original" | "wardrobe";
            equipped: EquippedOutfit;
          };
        };
        if (w.wardrobe?.equipped) setEquippedOutfit(w.wardrobe.equipped);
        if (w.wardrobe?.avatarMode) setAvatarMode(w.wardrobe.avatarMode);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!nameInput.trim() || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nameInput.trim() }),
      });
      if (res.ok) {
        setNotice("Nama panggilan berhasil diperbarui.");
        await loadProfile();
      } else {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setError(d.error || "Gagal memperbarui profil.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveStartDate(e: React.FormEvent) {
    e.preventDefault();
    if (!startDateInput || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ relationshipStartDate: startDateInput }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(d.error || "Gagal menyimpan tanggal jadian.");
        return;
      }
      setNotice(
        "Tanggal jadian disimpan! Counter Lama Hubungan & Milestone Wardrobe otomatis menyesuaikan."
      );
      await loadProfile();
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: currentPassword || undefined,
          newPassword,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Gagal mengganti password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setNotice("Password akun berhasil diperbarui.");
      await loadProfile();
    } finally {
      setBusy(false);
    }
  }

  async function handleSavePin(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(pinInput.trim())) {
      setError("PIN wajib terdiri dari 6 digit angka.");
      return;
    }
    if (pinConfirmInput.trim() !== pinInput.trim()) {
      setError("Konfirmasi PIN belum cocok. Ulangi PIN yang sama ya.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/auth/pin-setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin: pinInput.trim(),
          confirmPin: pinConfirmInput.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "Gagal menyimpan PIN.");
        return;
      }
      setPinInput("");
      setPinConfirmInput("");
      if (!profile?.hasActiveSession) {
        router.replace(data.redirectTo || "/");
        router.refresh();
        return;
      }
      setNotice("PIN pribadimu berhasil diperbarui (terenkripsi scrypt).");
      await loadProfile();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreatePairHash() {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create" }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Gagal membuat kode hash.");
        return;
      }
      setNotice("Kode hash pasangan siap dibagikan ke pasanganmu.");
      await loadProfile();
    } finally {
      setBusy(false);
    }
  }

  async function handleRedeemHash(e: React.FormEvent) {
    e.preventDefault();
    if (!redeemInput.trim() || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "redeem", pairHash: redeemInput.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        partnerName?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "Kode hash tidak valid atau sudah dipakai.");
        return;
      }
      setRedeemInput("");
      setNotice(
        `Berhasil terhubung 1-on-1 dengan ${data.partnerName || "pasanganmu"}!`
      );
      await loadProfile();
    } finally {
      setBusy(false);
    }
  }

  async function handleLockPin() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  async function handleSwitchAccount() {
    await fetch("/api/auth/device", { method: "DELETE" });
    router.replace("/daftar?tab=login");
    router.refresh();
  }

  if (loading || !profile) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#FAF9F6] text-xs font-medium text-[#6e6a64]">
        Memuat pengaturan profil...
      </div>
    );
  }

  const avatarRole: "him" | "her" =
    profile.gender === "female" ? "her" : "him";

  const navItems: {
    id: SettingsSection;
    label: string;
    desc: string;
    icon: typeof UserRound;
  }[] = [
    {
      id: "wardrobe",
      label: "Avatar Wardrobe",
      desc: "Outfit, koin & milestone shop",
      icon: Shirt,
    },
    {
      id: "profile",
      label: "Profil Saya",
      desc: "Nama panggilan & gender",
      icon: UserRound,
    },
    {
      id: "security",
      label: "Keamanan & Akun",
      desc: "Password, PIN & ganti akun",
      icon: ShieldCheck,
    },
    {
      id: "pair",
      label: "Pasangan (1-on-1)",
      desc: profile.paired
        ? `Terhubung: ${profile.partnerName}`
        : "Kode hash & hubungkan",
      icon: HeartHandshake,
    },
  ];

  return (
    <div className="min-h-dvh bg-[#FAF9F6] px-4 pb-16 pt-5 text-[#111111] sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Clean Floating Capsule Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-full border border-[#efeae4] bg-white/95 px-5 py-2.5 shadow-[0_12px_32px_rgba(24,22,23,0.055)] backdrop-blur-md">
          <Link href={profile.hasActiveSession ? "/" : "/login"}>
            <BrandLogo compact title="Profil & Pengaturan" />
          </Link>

          <div className="flex items-center gap-2">
            {profile.hasActiveSession ? (
              <Link
                href="/"
                className="pill-white inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Beranda
              </Link>
            ) : (
              <Link
                href="/login"
                className="pill-lily inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Masukkan PIN
              </Link>
            )}
          </div>
        </header>

        {/* Next-Step Guidance Banner when user has not entered Space yet (Supports Solo OR Paired!) */}
        {!profile.hasActiveSession && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f2dce3] bg-[#fdf3f6] px-5 py-4">
            <div>
              <p className="font-display text-sm font-bold text-[#111111]">
                {!profile.hasPin
                  ? "Langkah Terakhir: Buat PIN 6 Digit untuk Langsung Masuk"
                  : profile.paired
                    ? `Siap Masuk ke Ruang ${profile.name} & ${profile.partnerName}`
                    : `Siap Masuk ke Ruang Pribadi ${profile.name} (Mode Solo)`}
              </p>
              <p className="mt-0.5 text-xs text-[#5c5954]">
                {!profile.hasPin
                  ? "Buat PIN pribadimu di menu Keamanan — kamu bisa langsung pakai sendiri dulu (Mode Solo) dan hubungkan pasangan kapan saja!"
                  : "Masukkan PIN pribadimu untuk membuka Beranda, Catatan, Galeri, dan Kirim Lagu."}
              </p>
            </div>

            {!profile.hasPin ? (
              <button
                type="button"
                onClick={() => setSection("security")}
                className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Buat PIN & Masuk
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <Link
                href="/login"
                className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                Masuk Sekarang
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        )}

        {/* Global Feedback */}
        {notice && (
          <div className="flex items-center gap-2 rounded-2xl border border-[#dce7de] bg-[#eef4ef] px-4 py-3 text-xs font-semibold text-[#2f573a]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className="rounded-2xl border border-[#f2dce3] bg-[#fdf2f5] px-4 py-3 text-xs font-semibold text-[#a1465c]">
            {error}
          </div>
        )}

        {/* 2-Column Clay Profile & Wardrobe Layout */}
        <div className="grid items-start gap-6 md:grid-cols-12">
          {/* LEFT SIDEBAR: Live Layered Avatar Card + Settings Nav */}
          <aside className="space-y-4 md:col-span-3">
            <div className="clay-surface p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-16 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#f2dce3] bg-[#fdf3f6]">
                  {avatarMode === "wardrobe" ? (
                    <LayeredAvatar
                      equipped={equippedOutfit}
                      role={avatarRole}
                      size="xs"
                    />
                  ) : (
                    <img
                      src={`/mascot/${avatarRole}/01-happy.png?v=2`}
                      alt={profile.name}
                      style={{ imageRendering: "pixelated" }}
                      className="pixelated h-12 w-auto"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-display truncate text-base font-bold text-[#111111]">
                    {profile.name}
                  </p>
                  <p className="truncate text-xs text-[#6e6a64]">
                    {profile.email}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <span className="rounded-md bg-[#f5f3ee] px-2 py-0.5 text-[10px] font-semibold text-[#4a4742]">
                      {profile.gender === "female" ? "Perempuan" : "Laki-laki"}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        profile.paired
                          ? "bg-[#eef4ef] text-[#2f573a]"
                          : "bg-[#fdf2f5] text-[#a1465c]"
                      }`}
                    >
                      {profile.paired ? "Terhubung" : "Belum Terhubung"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <nav className="clay-surface space-y-1 p-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setError(null);
                      setNotice(null);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      active
                        ? "bg-[#f3c6d3]/65 text-[#111111]"
                        : "text-[#5c5954] hover:bg-[#f5f3ee] hover:text-[#111111]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold leading-tight">
                        {item.label}
                      </p>
                      <p className="truncate text-[11px] text-[#6e6a64]">
                        {item.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* RIGHT CONTENT PANEL */}
          <main className="md:col-span-9">
            {/* SECTION 1: AVATAR WARDROBE & MILESTONE SHOP */}
            {section === "wardrobe" && (
              <motion.section
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="clay-tray"
              >
                <div className="clay-surface p-5 sm:p-6">
                  <WardrobeStudio
                    onOutfitUpdated={(next, mode) => {
                      setEquippedOutfit(next);
                      setAvatarMode(mode);
                    }}
                  />
                </div>
              </motion.section>
            )}

            {/* SECTION 2: PROFIL SAYA */}
            {section === "profile" && (
              <motion.section
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="clay-tray"
              >
                <div className="clay-surface p-6 sm:p-7">
                  <h1 className="font-display text-xl font-bold text-[#111111]">
                    Profil Saya
                  </h1>
                  <p className="mt-1 text-xs text-[#5c5954]">
                    Atur nama panggilanmu. Gender dikunci permanen sesuai saat pendaftaran.
                  </p>

                  <form onSubmit={handleSaveProfile} className="mt-6 space-y-5">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#3f3d39]">
                        Email Akun
                      </label>
                      <input
                        type="text"
                        disabled
                        value={profile.email}
                        className="w-full cursor-not-allowed rounded-xl border border-[#ece9e2] bg-[#f5f3ee] px-4 py-2.5 text-sm text-[#6e6a64]"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#3f3d39]">
                        Nama Panggilan
                      </label>
                      <input
                        type="text"
                        required
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-4 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#3f3d39]">
                        Gender (Permanen)
                      </label>
                      <div className="inline-flex items-center gap-2 rounded-xl border border-[#ece9e2] bg-[#f5f3ee] px-4 py-2.5 text-sm font-semibold text-[#4a4742]">
                        <Lock className="h-3.5 w-3.5 text-[#7a7670]" />
                        <span>
                          {profile.gender === "female"
                            ? "Perempuan"
                            : "Laki-laki"}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#7a7670]">
                        Gender dikunci permanen sesuai pilihan saat pendaftaran dan tidak dapat diubah.
                      </p>
                    </div>

                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={busy}
                        className="clay-btn-primary px-5 py-2.5 text-xs"
                      >
                        Simpan Perubahan
                      </button>
                    </div>
                  </form>
                </div>
              </motion.section>
            )}

            {/* SECTION 3: KEAMANAN & AKUN */}
            {section === "security" && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-5"
              >
                <section className="clay-tray">
                  <div className="clay-surface p-6">
                    <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#111111]">
                      <ShieldCheck className="h-4.5 w-4.5" />
                      {profile.hasPassword
                        ? "Ganti Password Akun"
                        : "Buat Password Akun"}
                    </h2>
                    <p className="mt-1 text-xs text-[#5c5954]">
                      Minimal 8 karakter, dienkripsi dengan scrypt.
                    </p>
                    <form
                      onSubmit={handleUpdatePassword}
                      className="mt-4 max-w-md space-y-3"
                    >
                      {profile.hasPassword && (
                        <input
                          type="password"
                          required
                          placeholder="Password lama"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-4 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                        />
                      )}
                      <input
                        type="password"
                        required
                        minLength={8}
                        placeholder="Password baru (min. 8 karakter)"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-4 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="clay-btn-primary px-5 py-2.5 text-xs"
                      >
                        {profile.hasPassword
                          ? "Perbarui Password"
                          : "Simpan Password"}
                      </button>
                    </form>
                  </div>
                </section>

                <section className="clay-tray-lily">
                  <div className="clay-surface p-6">
                    <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#111111]">
                      <KeyRound className="h-4.5 w-4.5" />
                      {profile.hasPin ? "Ubah PIN Pribadi" : "Buat PIN Pribadi"}
                    </h2>
                    <p className="mt-1 text-xs text-[#5c5954]">
                      PIN wajib 6 digit angka untuk membuka perangkatmu sendiri saat membuka Web/PWA.
                    </p>
                    <form
                      onSubmit={handleSavePin}
                      className="mt-4 max-w-md space-y-3"
                    >
                      <input
                        type="password"
                        inputMode="numeric"
                        minLength={6}
                        maxLength={6}
                        required
                        placeholder="PIN baru (wajib 6 digit angka)"
                        value={pinInput}
                        onChange={(e) =>
                          setPinInput(e.target.value.replace(/\D/g, ""))
                        }
                        className="font-mono-code w-full rounded-2xl border border-[#e8e3dd] bg-[#faf8f6] px-4 py-2.5 text-sm tracking-widest text-[#181617] focus:border-[#181617] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        placeholder="Ulangi PIN baru untuk konfirmasi"
                        value={pinConfirmInput}
                        onChange={(e) =>
                          setPinConfirmInput(e.target.value.replace(/\D/g, ""))
                        }
                        className="font-mono-code w-full rounded-2xl border border-[#e8e3dd] bg-[#faf8f6] px-4 py-2.5 text-sm tracking-widest text-[#181617] focus:border-[#181617] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="pill-lily inline-flex items-center gap-1.5 px-5 py-2.5 text-xs"
                      >
                        Simpan PIN Baru
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </div>
                </section>

                <section className="clay-surface flex flex-wrap items-center justify-between gap-3 p-5">
                  <div>
                    <p className="font-display text-sm font-bold text-[#111111]">
                      Sesi Perangkat
                    </p>
                    <p className="text-xs text-[#6e6a64]">
                      Kunci layar kembali ke PIN atau keluar penuh untuk berganti akun.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleLockPin}
                      className="clay-btn-stone inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Kunci PIN
                    </button>
                    <button
                      type="button"
                      onClick={handleSwitchAccount}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#f2dce3] bg-[#fdf2f5] px-3.5 py-2 text-xs font-semibold text-[#a1465c] hover:bg-[#fae4eb]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Keluar & Ganti Akun
                    </button>
                  </div>
                </section>
              </motion.div>
            )}

            {/* SECTION 4: PASANGAN (1-on-1 Laki-laki & Perempuan) */}
            {section === "pair" && (
              <motion.section
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="clay-tray"
              >
                <div className="clay-surface p-6 sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-xl font-bold text-[#111111]">
                        Hubungkan Pasangan
                      </h2>
                      <p className="mt-1 text-xs text-[#5c5954]">
                        Khusus pasangan Laki-laki & Perempuan (1 akun maksimal 1 pasangan).
                      </p>
                    </div>

                    {!profile.paired && (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPairMode("create")}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                            pairMode === "create"
                              ? "bg-[#f3c6d3] text-[#111111]"
                              : "bg-[#f5f3ee] text-[#5c5954]"
                          }`}
                        >
                          Kode Pasangan Saya
                        </button>
                        <button
                          type="button"
                          onClick={() => setPairMode("redeem")}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                            pairMode === "redeem"
                              ? "bg-[#f3c6d3] text-[#111111]"
                              : "bg-[#f5f3ee] text-[#5c5954]"
                          }`}
                        >
                          Masukkan Kode Pasangan
                        </button>
                      </div>
                    )}
                  </div>

                  {profile.paired ? (
                    <div className="mt-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#dce7de] bg-[#eef4ef] p-5">
                        <div className="flex items-center gap-3">
                          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#2f573a] text-white">
                            <HeartHandshake className="h-5 w-5" />
                          </span>
                          <div>
                            <p className="font-display text-sm font-bold text-[#111111]">
                              Terhubung 1-on-1 dengan {profile.partnerName}
                            </p>
                            <p className="text-xs text-[#2f573a]">
                              Gender pasangan:{" "}
                              {profile.partnerGender === "female"
                                ? "Perempuan"
                                : "Laki-laki"}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSection("wardrobe")}
                          className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                        >
                          Buka Avatar Wardrobe
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Relationship Start Date Picker for Accurate Counter & Milestone Unlocks */}
                      <form
                        onSubmit={handleSaveStartDate}
                        className="rounded-2xl border border-[#ece9e2] bg-[#faf9f6] p-5"
                      >
                        <div className="flex items-center gap-2">
                          <CalendarHeart className="h-4 w-4 text-[#9c4c61]" />
                          <p className="font-display text-sm font-bold text-[#111111]">
                            Tanggal Jadian Kalian Berdua
                          </p>
                        </div>
                        <p className="mt-1 text-xs text-[#5c5954]">
                          Menentukan hitungan Lama Hubungan di Beranda serta pembukaan otomatis item Limited Milestone (seperti Ring Halo Emas 365 hari).
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-2.5">
                          <input
                            type="date"
                            required
                            max={new Date().toISOString().slice(0, 10)}
                            value={startDateInput}
                            onChange={(e) => setStartDateInput(e.target.value)}
                            className="rounded-xl border border-[#e5e2dc] bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] focus:border-[#111111] focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={busy}
                            className="clay-btn-primary px-4 py-2 text-xs"
                          >
                            Simpan Tanggal Jadian
                          </button>
                        </div>
                      </form>
                    </div>
                  ) : pairMode === "redeem" ? (
                    <form
                      onSubmit={handleRedeemHash}
                      className="mt-5 flex flex-col gap-2.5 sm:flex-row"
                    >
                      <input
                        type="text"
                        required
                        placeholder="HNT-XXXX-XXXX-XXXX"
                        value={redeemInput}
                        onChange={(e) =>
                          setRedeemInput(e.target.value.toUpperCase())
                        }
                        className="font-mono-code flex-1 rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-4 py-2.5 text-sm font-semibold tracking-wider text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="clay-btn-primary inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Redeem & Hubungkan
                      </button>
                    </form>
                  ) : (
                    <div className="mt-5 rounded-2xl border border-[#ece9e2] bg-[#faf9f6] p-5">
                      {profile.pendingPairHash ? (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold text-[#5c5954]">
                              Kirim kode hash sekali pakai ini ke pasanganmu:
                            </p>
                            <p className="font-mono-code mt-1 text-base font-bold text-[#111111]">
                              {profile.pendingPairHash}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (!profile.pendingPairHash) return;
                              navigator.clipboard.writeText(
                                profile.pendingPairHash
                              );
                              setCopied(true);
                              window.setTimeout(() => setCopied(false), 1800);
                            }}
                            className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                          >
                            {copied ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            {copied ? "Tersalin" : "Salin Hash"}
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-xs text-[#5c5954]">
                            Buat kode hash unik untuk di-redeem pasanganmu di halaman Profil mereka.
                          </p>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleCreatePairHash}
                            className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Buat Kode Hash
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </motion.section>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
