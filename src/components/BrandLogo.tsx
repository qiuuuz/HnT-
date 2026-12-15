"use client";

import { Flower2 } from "lucide-react";

interface BrandLogoProps {
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

export function BrandLogo({
  title = "HnT",
  subtitle,
  compact = false,
}: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`inline-flex items-center justify-center rounded-xl bg-[#111111] text-[#f3c6d3] shadow-xs ${
          compact ? "h-7 w-7" : "h-8 w-8"
        }`}
      >
        <Flower2 className={compact ? "h-4 w-4" : "h-4.5 w-4.5"} strokeWidth={2.2} />
      </span>
      <span className="flex flex-col text-left leading-tight">
        <span
          className={`font-display font-bold tracking-tight text-[#111111] ${
            subtitle ? "text-sm" : "text-lg"
          }`}
        >
          {title}
        </span>
        {subtitle && (
          <span className="text-[11px] font-medium text-[#6e6a64]">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
