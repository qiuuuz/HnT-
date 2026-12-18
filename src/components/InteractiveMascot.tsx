"use client";

import { useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
} from "motion/react";
import type { MascotExpression, MascotRole } from "@/types";

interface InteractiveMascotProps {
  mode: "couple" | MascotRole;
  expression?: MascotExpression;
  size?: "sm" | "md" | "lg";
  interactive?: boolean;
  label?: string;
  initialBubble?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: { couple: "h-16 w-auto", single: "h-14 w-auto" },
  md: { couple: "h-28 w-auto sm:h-32", single: "h-24 w-auto sm:h-28" },
  lg: { couple: "h-36 w-auto sm:h-44", single: "h-32 w-auto sm:h-36" },
};

/**
 * Cursor-reactive pixel mascot (non-pet).
 * - Expression stays faithful to its assigned `expression` prop (never randomly changes on click).
 * - Smoothly leans, tilts, and magnetically follows the cursor on hover with gentle idle breathing.
 */
export function InteractiveMascot({
  mode,
  expression = "01-happy",
  size = "md",
  interactive = true,
  label,
  initialBubble,
  className = "",
}: InteractiveMascotProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rawRotate = useMotionValue(0);

  const springX = useSpring(rawX, { stiffness: 260, damping: 18 });
  const springY = useSpring(rawY, { stiffness: 260, damping: 18 });
  const springRotate = useSpring(rawRotate, { stiffness: 260, damping: 18 });

  const src =
    mode === "couple"
      ? "/mascot/couple.png?v=2"
      : `/mascot/${mode}/${expression}.png?v=2`;

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!interactive || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const relX = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const relY = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const clampedX = Math.max(-1, Math.min(1, relX));
    const clampedY = Math.max(-1, Math.min(1, relY));

    rawX.set(clampedX * 10);
    rawY.set(clampedY * 8);
    rawRotate.set(clampedX * 8);
  }

  function handlePointerLeave() {
    setHovered(false);
    rawX.set(0);
    rawY.set(0);
    rawRotate.set(0);
  }

  return (
    <div
      ref={containerRef}
      onPointerEnter={() => interactive && setHovered(true)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`relative inline-flex flex-col items-center p-2 ${className}`}
    >
      {/* Optional static/contextual speech bubble */}
      <AnimatePresence>
        {initialBubble && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.92 }}
            animate={{ opacity: 1, y: hovered ? -6 : -2, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.92 }}
            transition={{ type: "spring", stiffness: 320, damping: 24 }}
            className="pointer-events-none absolute -top-8 z-20 whitespace-nowrap rounded-xl border border-[#e8e5df] bg-white px-3 py-1 text-[11px] font-semibold text-[#111111] shadow-xs"
          >
            {initialBubble}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cursor-tracking magnetic wrapper */}
      <motion.div
        style={
          interactive
            ? { x: springX, y: springY, rotate: springRotate }
            : undefined
        }
        animate={hovered && interactive ? { scale: 1.08 } : { scale: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 20 }}
      >
        {/* Grounded living breathing (feet anchored at bottom — never floats) */}
        <motion.div
          animate={{
            scaleY: [1, 1.028, 1],
            scaleX: [1, 0.986, 1],
          }}
          transition={{ duration: 2.9, repeat: Infinity, ease: "easeInOut" }}
          className="origin-bottom"
        >
          <img
            src={src}
            alt={label || "Maskot HnT"}
            draggable={false}
            className={`pixelated drop-shadow-[0_6px_12px_rgba(17,17,17,0.12)] ${
              mode === "couple" ? SIZE_MAP[size].couple : SIZE_MAP[size].single
            }`}
          />
        </motion.div>
      </motion.div>

      {label && (
        <span className="mt-1.5 text-xs font-semibold text-[#5c5954]">
          {label}
        </span>
      )}
    </div>
  );
}
