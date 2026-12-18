"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import {
  getDefaultOutfitForRole,
  getOutfitPreloadUrls,
  getWardrobeCatalog,
  resolveAvatarLayers,
  type EquippedOutfit,
  type WardrobeClipKey,
  type WardrobePoseFrame,
} from "@/lib/wardrobe";

export type AvatarPose =
  | "idle"
  | "walk"
  | "jump"
  | "fall"
  | "climb"
  | "wave"
  | "sit"
  | "sleep"
  | "express"
  | "kangen"
  | "sayang"
  | "peluk"
  | "semangat"
  | "hehe"
  | "istirahat";

interface LayeredAvatarProps {
  equipped?: EquippedOutfit | null;
  role?: "him" | "her";
  overrideExpressionId?: string;
  pose?: AvatarPose;
  climbWall?: "left" | "right" | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  flipLeft?: boolean;
  interactive?: boolean;
  showShadow?: boolean;
  label?: string;
  bubble?: string;
  className?: string;
}

const missingPoseUrls = new Set<string>();

const SIZE_CLASSES: Record<NonNullable<LayeredAvatarProps["size"]>, string> = {
  xs: "w-12",
  sm: "w-20",
  md: "w-28 sm:w-32",
  lg: "w-36 sm:w-44",
  xl: "w-44 sm:w-52",
};

function mapPoseToClipKey(pose: AvatarPose): WardrobeClipKey {
  switch (pose) {
    case "walk":
      return "walk";
    case "jump":
    case "fall":
      return "jump";
    case "climb":
      return "climb";
    case "kangen":
    case "sayang":
    case "peluk":
    case "semangat":
    case "hehe":
    case "istirahat":
      return pose;
    default:
      return "idle";
  }
}

export function LayeredAvatar({
  equipped,
  role = "him",
  overrideExpressionId,
  pose = "idle",
  climbWall = null,
  size = "md",
  flipLeft = false,
  interactive = false,
  showShadow = false,
  label,
  bubble,
  className = "",
}: LayeredAvatarProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const smoothX = useSpring(rawX, { stiffness: 220, damping: 20 });
  const smoothY = useSpring(rawY, { stiffness: 220, damping: 20 });
  const tilt = useTransform(smoothX, [-10, 10], [-4, 4]);

  const catalog = getWardrobeCatalog();
  const activeOutfit = useMemo(
    () => equipped || getDefaultOutfitForRole(role),
    [equipped, role]
  );

  // Preload all pose frames for this outfit so frame transitions have 0ms flicker
  useEffect(() => {
    if (pose === "idle" && !showShadow) return;
    const urls = getOutfitPreloadUrls(activeOutfit, catalog);
    urls.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, [activeOutfit, catalog, pose, showShadow]);

  // Real sprite-frame clip playback driven by catalog.json -> animations.clips
  const clipKey = mapPoseToClipKey(pose);
  const clip = catalog.animations?.clips?.[clipKey] ?? {
    frames: ["idle"] as WardrobePoseFrame[],
    fps: 1,
  };
  const [frameIndex, setFrameIndex] = useState(0);

  useEffect(() => {
    setFrameIndex(0);
    if (clip.frames.length <= 1) return;
    const intervalMs = Math.max(60, Math.round(1000 / Math.max(1, clip.fps)));
    const timer = window.setInterval(() => {
      setFrameIndex((i) => (i + 1) % clip.frames.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [clip.fps, clip.frames.length, clipKey]);

  const activePoseFrame: WardrobePoseFrame =
    clip.frames[frameIndex % clip.frames.length] || "idle";

  const layers = resolveAvatarLayers(
    activeOutfit,
    catalog,
    overrideExpressionId,
    activePoseFrame
  );

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!interactive || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    rawX.set(Math.max(-10, Math.min(10, nx * 8)));
    rawY.set(Math.max(-8, Math.min(8, ny * 6)));
  }

  function handlePointerLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  // Subtle tilt only for climbing walls or waving/sitting (actual leg/arm motion comes from real v3 pose PNGs!)
  const extraRotate =
    pose === "climb" ? (climbWall === "left" ? 6 : -6) : 0;

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`relative inline-flex flex-col items-center select-none ${className}`}
    >
      {bubble && (
        <motion.div
          key={bubble}
          initial={{ opacity: 0, y: 4, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="mb-2 max-w-[200px] rounded-xl border border-[#ece9e2] bg-white px-3 py-1.5 text-center text-[11px] font-semibold text-[#111111] shadow-xs"
        >
          {bubble}
        </motion.div>
      )}

      <motion.div
        style={{
          aspectRatio: `${catalog.canvas.outputWidth} / ${catalog.canvas.outputHeight}`,
          ...(interactive ? { x: smoothX, y: smoothY, rotate: tilt } : {}),
        }}
        className={`relative ${SIZE_CLASSES[size]}`}
      >
        {showShadow && pose !== "climb" && (
          <div
            className={`pointer-events-none absolute bottom-0 left-1/2 h-2 w-[62%] -translate-x-1/2 rounded-full bg-[#111111]/22 blur-[2px] transition-transform duration-150 ${
              pose === "jump" || pose === "fall" ? "scale-x-75 opacity-60" : ""
            }`}
          />
        )}

        <motion.div
          animate={
            pose === "wave" || pose === "express"
              ? {
                  y: 0,
                  scaleY: [1, 1.032, 1],
                  scaleX: [1, 0.985, 1],
                  rotate: [0, -2, 2, 0],
                }
              : pose === "sit" || pose === "sleep"
                ? {
                    y: 2,
                    scaleY: [1, 0.978, 1],
                    scaleX: [1, 1.016, 1],
                    rotate: 0,
                  }
                : pose === "idle"
                  ? {
                      y: 0,
                      scaleY: [1, 1.026, 1],
                      scaleX: [1, 0.988, 1],
                      rotate: 0,
                    }
                  : { y: 0, scaleY: 1, scaleX: 1, rotate: extraRotate }
          }
          transition={
            pose === "wave" || pose === "express"
              ? { duration: 1.1, repeat: Infinity, ease: "easeInOut" }
              : pose === "sit" || pose === "sleep"
                ? { duration: 3.1, repeat: Infinity, ease: "easeInOut" }
                : pose === "idle"
                  ? { duration: 2.9, repeat: Infinity, ease: "easeInOut" }
                  : { duration: 0.16 }
          }
          className="relative h-full w-full origin-bottom"
        >
          <div
            className="relative h-full w-full"
            style={flipLeft ? { transform: "scaleX(-1)" } : undefined}
          >
            {layers.map((layer) => {
              const resolvedSrc = missingPoseUrls.has(layer.src)
                ? layer.fallbackSrc
                : layer.src;
              return (
                <img
                  key={layer.key}
                  src={resolvedSrc}
                  alt={layer.alt}
                  draggable={false}
                  onError={(e) => {
                    if (layer.src !== layer.fallbackSrc) {
                      missingPoseUrls.add(layer.src);
                      e.currentTarget.src = layer.fallbackSrc;
                    }
                  }}
                  style={{
                    zIndex: layer.zIndex,
                    imageRendering: "pixelated",
                    transform:
                      layer.headBobPercent !== 0
                        ? `translateY(${layer.headBobPercent}%)`
                        : undefined,
                  }}
                  className="pixelated pointer-events-none absolute inset-0 h-full w-full object-contain"
                />
              );
            })}
          </div>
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
