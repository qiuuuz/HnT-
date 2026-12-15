"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookHeart,
  Heart,
  HeartHandshake,
  Images,
  LogOut,
  MessageCircleHeart,
  Music2,
  UserRound,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useCouple } from "@/components/CoupleContext";
import { AutonomousShimeji } from "@/components/AutonomousShimeji";
import { PartnerAiPet } from "@/components/PartnerAiPet";
import { PushBellButton } from "@/components/PushBellButton";

const NAV_ITEMS = [
  { href: "/", label: "Beranda", shortLabel: "Beranda", icon: Heart },
  { href: "/catatan", label: "Catatan", shortLabel: "Catatan", icon: BookHeart },
  { href: "/galeri", label: "Galeri", shortLabel: "Galeri", icon: Images },
  { href: "/lagu", label: "Kirim Lagu", shortLabel: "Lagu", icon: Music2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, partnerOnline, pendingDeleteCount } = useCouple();
  const [petVisible, setPetVisible] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem("hnt_pet_visible") === "1") {
        setPetVisible(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function togglePet(next?: boolean) {
    setPetVisible((prev) => {
      const value = typeof next === "boolean" ? next : !prev;
      try {
        window.localStorage.setItem("hnt_pet_visible", value ? "1" : "0");
      } catch {
        // ignore
      }
      return value;
    });
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="min-h-dvh pb-28 md:pb-16">
      {/* Clay-style Floating White Pill Navbar */}
      <div className="sticky top-0 z-30 px-3 pt-3 sm:px-6 sm:pt-4">
        <header className="mx-auto flex max-w-6xl items-center justify-between rounded-2xl border border-[#eae7e1] bg-white/95 px-4 py-2.5 shadow-[0_8px_24px_rgba(17,17,17,0.05)] backdrop-blur-md">
          {/* Left: Brand + Desktop Nav */}
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center">
              <BrandLogo />
            </Link>

            <nav className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-sm font-medium transition-colors ${
                      active
                        ? "bg-[#f3c6d3] font-semibold text-[#111111]"
                        : "text-[#5c5954] hover:bg-[#f5f3ee] hover:text-[#111111]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                    {item.href === "/galeri" && pendingDeleteCount > 0 && (
                      <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#111111] px-1 text-[10px] font-bold text-white">
                        {pendingDeleteCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: Presence + Pet (when paired) + Push + Profile + Logout */}
          <div className="flex items-center gap-2">
            {profile.isPaired !== false ? (
              <>
                <span className="hidden items-center gap-1.5 rounded-xl bg-[#f5f3ee] px-3 py-1.5 text-xs font-medium text-[#4a4742] lg:inline-flex">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      partnerOnline ? "bg-[#3d8b52]" : "bg-[#c7c3bc]"
                    }`}
                  />
                  {partnerOnline
                    ? `${profile.partnerName} online`
                    : `${profile.name} & ${profile.partnerName}`}
                </span>

                <button
                  type="button"
                  onClick={() => togglePet()}
                  title={
                    petVisible
                      ? `Sembunyikan Pet ${profile.partnerName}`
                      : `Munculkan Pet ${profile.partnerName}`
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    petVisible
                      ? "bg-[#111111] text-white"
                      : "bg-[#f5f3ee] text-[#111111] hover:bg-[#f3c6d3]"
                  }`}
                >
                  <MessageCircleHeart className="h-3.5 w-3.5" />
                  <span>{petVisible ? "Tutup Pet" : "Munculkan Pet"}</span>
                </button>
              </>
            ) : (
              <Link
                href="/profil"
                className="hidden items-center gap-1.5 rounded-xl bg-[#fdf2f5] px-3 py-1.5 text-xs font-semibold text-[#9c4c61] transition-colors hover:bg-[#f3c6d3] hover:text-[#111111] sm:inline-flex"
              >
                <HeartHandshake className="h-3.5 w-3.5" />
                Mode Solo · Hubungkan Pasangan
              </Link>
            )}

            <PushBellButton />

            <Link
              href="/profil"
              title="Profil, Password, PIN & Maskot"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#ece9e2] bg-[#faf9f6] px-3 py-1.5 transition-colors hover:border-[#d8d3ca] hover:bg-[#f3f1ec]"
            >
              <UserRound className="h-3.5 w-3.5 text-[#5c5954]" />
              <span className="hidden text-xs font-semibold text-[#111111] sm:inline">
                {profile.name}
              </span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#f3f1ec] text-[#5c5954] transition-colors hover:bg-[#111111] hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>
      </div>

      {/* Subtle Demo Mode Notice */}
      {profile.isDemoMode && (
        <div className="mx-auto mt-3 max-w-6xl px-4 sm:px-6">
          <div className="rounded-xl border border-[#e6e3dc] bg-[#f7f6f2] px-4 py-2 text-center text-xs text-[#5c5954]">
            Mode Preview Lokal — isi{" "}
            <code className="font-mono-code rounded bg-white px-1.5 py-0.5 text-[11px] text-[#111111]">
              .env.local
            </code>{" "}
            dengan Supabase untuk sinkronisasi realtime & simpan permanen di semua perangkat.
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">{children}</main>

      {/* Autonomous Shimeji character walking & climbing around the web frame */}
      <AutonomousShimeji />

      {/* Floating Partner AI Pet Companion (active when paired, toggled via navbar) */}
      {profile.isPaired !== false && (
        <PartnerAiPet visible={petVisible} onClose={() => togglePet(false)} />
      )}

      {/* Mobile Floating Bottom Dock */}
      <nav className="fixed inset-x-3 bottom-3 z-30 rounded-2xl border border-[#e8e5df] bg-white/95 p-1.5 shadow-[0_12px_30px_rgba(17,17,17,0.1)] backdrop-blur-md md:hidden">
        <div className="grid grid-cols-4 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-semibold transition-colors ${
                  active
                    ? "bg-[#f3c6d3] text-[#111111]"
                    : "text-[#6b6761] hover:text-[#111111]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.shortLabel}</span>
                {item.href === "/galeri" && pendingDeleteCount > 0 && (
                  <span className="absolute right-5 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#111111] px-1 text-[10px] font-bold text-white">
                    {pendingDeleteCount}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
