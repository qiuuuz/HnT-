"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, type LucideIcon } from "lucide-react";

export interface NavbarDropdownItem {
  id: string;
  label: string;
  description?: string;
  icon: LucideIcon;
  href?: string;
  onClick?: () => void;
  active?: boolean;
  badge?: string | number;
  tone?: "default" | "lily" | "sage" | "danger";
}

interface NavbarDropdownProps {
  label: string;
  icon?: LucideIcon;
  items: NavbarDropdownItem[];
  align?: "left" | "right";
  triggerVariant?: "ghost" | "pill-white" | "pill-lily";
  active?: boolean;
  dotColor?: string;
}

const ICON_TONE: Record<NonNullable<NavbarDropdownItem["tone"]>, string> = {
  default: "bg-[#f6f3ef] text-[#2c2826] group-hover:bg-[#fcebf1] group-hover:text-[#9c4c61]",
  lily: "bg-[#fcebf1] text-[#9c4c61] group-hover:bg-[#f6c4d7] group-hover:text-[#24141b]",
  sage: "bg-[#eff5f0] text-[#2f573a] group-hover:bg-[#dfeee2] group-hover:text-[#1f4128]",
  danger: "bg-[#fdf1f3] text-[#a33b52] group-hover:bg-[#f9dce2] group-hover:text-[#7f263b]",
};

export function NavbarDropdown({
  label,
  icon: TriggerIcon,
  items,
  align = "left",
  triggerVariant = "ghost",
  active = false,
  dotColor,
}: NavbarDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleMouseEnter = () => {
    clearCloseTimer();
    setOpen(true);
  };

  const handleMouseLeave = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 140);
  };

  useEffect(() => {
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      clearCloseTimer();
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const triggerClass =
    triggerVariant === "pill-lily"
      ? "pill-lily px-4 py-2 text-xs sm:text-sm"
      : triggerVariant === "pill-white"
        ? "pill-white px-4 py-2 text-xs sm:text-sm"
        : active || open
          ? "pill-lily px-4 py-2 text-sm"
          : "rounded-full px-4 py-2 text-sm font-medium text-[#5f5b58] transition-colors hover:bg-[#f6f3ef] hover:text-[#181617]";

  return (
    <div
      ref={rootRef}
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 ${triggerClass}`}
      >
        {dotColor && <span className={`h-2 w-2 rounded-full ${dotColor}`} />}
        {TriggerIcon && <TriggerIcon className="h-3.5 w-3.5" />}
        <span>{label}</span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 28 }}
          className="inline-flex items-center"
        >
          <ChevronDown className="h-3.5 w-3.5 opacity-75" />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{
              type: "spring",
              stiffness: 360,
              damping: 29,
              mass: 0.72,
            }}
            className={`absolute top-full z-50 mt-2.5 w-72 origin-top rounded-[28px] border border-[#efeae4] bg-white/96 p-2 shadow-[0_22px_52px_rgba(24,22,23,0.11)] backdrop-blur-xl ${
              align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left"
            }`}
          >
            <div className="space-y-1">
              {items.map((item, idx) => {
                const Icon = item.icon;
                const toneClass = ICON_TONE[item.tone || "default"];

                const content = (
                  <motion.div
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      delay: idx * 0.035,
                      duration: 0.2,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`group flex items-center gap-3 rounded-[20px] px-3 py-2.5 transition-all ${
                      item.active
                        ? "pill-well-lily text-[#24141b]"
                        : "hover:bg-[#faf7f5]"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${toneClass}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>

                    <div className="min-w-0 flex-1 text-left">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display truncate text-sm font-bold text-[#181617]">
                          {item.label}
                        </span>
                        {item.badge !== undefined && item.badge !== 0 && (
                          <span className="pill-lily inline-flex h-5 min-w-5 items-center justify-center px-1.5 text-[10px]">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="truncate text-[11px] text-[#7c7772]">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </motion.div>
                );

                if (item.href) {
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      role="menuitem"
                      onClick={() => setOpen(false)}
                      className="block"
                    >
                      {content}
                    </Link>
                  );
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      item.onClick?.();
                    }}
                    className="block w-full text-left"
                  >
                    {content}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
