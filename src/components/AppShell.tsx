"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookHeart,
  Compass,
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
import {
  NavbarDropdown,
  type NavbarDropdownItem,
} from "@/components/NavbarDropdown";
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

  const isSolo = profile.isPaired === false;

  const spaceMenuItems: NavbarDropdownItem[] = [
    {
      id: "catatan",
      label: isSolo ? "Catatan Pribadi" : "Catatan Berdua",
      description: isSolo
        ? "Jurnal harian, ide & mood pribadimu"
        : `Surat kecil realtime dengan ${profile.partnerName}`,
      icon: BookHeart,
      href: "/catatan",
      active: pathname === "/catatan",
      tone: "lily",
    },
    {
      id: "galeri",
      label: isSolo ? "Galeri Pribadi" : "Galeri Berdua",
      description: isSolo
        ? "Album foto pribadi ber-folder"
        : "Album bersama & persetujuan hapus",
      icon: Images,
      href: "/galeri",
      active: pathname === "/galeri",
      badge: !isSolo && pendingDeleteCount > 0 ? pendingDeleteCount : undefined,
      tone: "sage",
    },
    {
      id: "lagu",
      label: "Kirim Lagu",
      description: "Dinding pesan lagu publik",
      icon: Music2,
      href: "/lagu",
      active: pathname === "/lagu",
      tone: "default",
    },
  ];

  const accountMenuItems: NavbarDropdownItem[] = [
    {
      id: "profil",
      label: "Profil & Wardrobe",
      description: "Ganti outfit, PIN & pengaturan akun",
      icon: UserRound,
      href: "/profil",
      active: pathname === "/profil",
      tone: "lily",
    },
    ...(profile.isPaired !== false
      ? [
          {
            id: "pet",
            label: petVisible ? "Sembunyikan Pet" : "Munculkan Pet",
            description: partnerOnline
              ? `${profile.partnerName} sedang online`
              : `Teman AI karakter ${profile.partnerName}`,
            icon: MessageCircleHeart,
            onClick: () => togglePet(),
            active: petVisible,
            tone: "sage" as const,
          },
        ]
      : [
          {
            id: "pair",
            label: "Hubungkan Pasangan",
            description: "Tukar kode pasangan 1-on-1",
            icon: HeartHandshake,
            href: "/profil",
            tone: "sage" as const,
          },
        ]),
    {
      id: "logout",
      label: "Keluar",
      description: "Kunci sesi & kembali ke layar PIN",
      icon: LogOut,
      onClick: handleLogout,
      tone: "danger",
    },
  ];

  return (
    <div className="min-h-dvh pb-32 md:pb-20">
      {/* Soft Floating Capsule Navbar with Smooth Framer Motion Dropdowns */}
      <div className="sticky top-0 z-30 px-4 pt-4 sm:px-6 sm:pt-5">
        <header className="mx-auto flex max-w-5xl items-center justify-between rounded-full border border-[#efeae4] bg-white/90 px-4 py-2.5 shadow-[0_12px_32px_rgba(24,22,23,0.055)] backdrop-blur-md sm:px-5">
          {/* Left: Brand + Beranda + Ruang Dropdown */}
          <div className="flex items-center gap-4 sm:gap-5">
            <Link href="/" className="flex items-center pl-1">
              <BrandLogo />
            </Link>

            <nav className="hidden items-center gap-1.5 md:flex">
              <Link
                href="/"
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm transition-all ${
                  pathname === "/"
                    ? "pill-lily"
                    : "font-medium text-[#5f5b58] hover:bg-[#f6f3ef] hover:text-[#181617]"
                }`}
              >
                <Heart className="h-3.5 w-3.5" />
                Beranda
              </Link>

              <NavbarDropdown
                label="Ruang"
                icon={Compass}
                items={spaceMenuItems}
                active={
                  pathname === "/catatan" ||
                  pathname === "/galeri" ||
                  pathname === "/lagu"
                }
              />
            </nav>
          </div>

          {/* Right: Push + Account Smooth Dropdown */}
          <div className="flex items-center gap-2">
            <PushBellButton />

            <NavbarDropdown
              label={profile.name}
              icon={UserRound}
              items={accountMenuItems}
              align="right"
              triggerVariant="pill-white"
              dotColor={
                profile.isPaired !== false
                  ? partnerOnline
                    ? "bg-[#3d8b52]"
                    : "bg-[#cbc6c0]"
                  : undefined
              }
            />
          </div>
        </header>
      </div>

      {/* Main Content — generous breathing room */}
      <main className="mx-auto max-w-5xl px-4 pt-10 sm:px-6 sm:pt-12">
        {children}
      </main>

      {/* Autonomous Shimeji character walking & climbing around the web frame */}
      <AutonomousShimeji />

      {/* Floating Partner AI Pet Companion (active when paired, toggled via navbar) */}
      {profile.isPaired !== false && (
        <PartnerAiPet visible={petVisible} onClose={() => togglePet(false)} />
      )}

      {/* Mobile Floating Pill Dock */}
      <nav className="fixed inset-x-4 bottom-4 z-30 rounded-full border border-[#efeae4] bg-white/95 p-1.5 shadow-[0_14px_34px_rgba(24,22,23,0.1)] backdrop-blur-md md:hidden">
        <div className="grid grid-cols-4 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[11px] font-semibold transition-all ${
                  active
                    ? "pill-lily"
                    : "text-[#6b6761] hover:text-[#181617]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.shortLabel}</span>
                {item.href === "/galeri" && pendingDeleteCount > 0 && (
                  <span className="absolute right-5 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#24141b] px-1 text-[10px] font-bold text-white">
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
