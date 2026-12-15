"use client";

import { usePathname } from "next/navigation";
import { LilyAscii3DCanvas } from "@/components/LilyAscii3DCanvas";

/**
 * Clean Clay-inspired white canvas with subtle sage/lily botanical tint.
 * - On inner pages: clean crisp white canvas + subtle 3D ASCII lily backdrop.
 * - On /login: /login renders its own full-bleed Clay Hero with hero-clarity 3D ASCII Lily Bouquet.
 */
export function LilyScrollBackground() {
  const pathname = usePathname();
  const isLanding = pathname === "/login";

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-20 select-none bg-[#FFFFFF]"
      />
      {!isLanding && <LilyAscii3DCanvas variant="backdrop" />}
    </>
  );
}
