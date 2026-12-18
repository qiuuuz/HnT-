"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Heart, Sparkles, X } from "lucide-react";
import interactionsSpec from "../../public/mascot/animations/interactions/interactions.json";
import { LayeredAvatar, type AvatarPose } from "@/components/LayeredAvatar";
import { ShimejiSpriteCanvas } from "@/components/ShimejiSpriteCanvas";
import { mapExpressionToWardrobeId, type EquippedOutfit } from "@/lib/wardrobe";
import type { PingAnimationData } from "@/components/MascotPingStage";
import type { MascotExpression, MascotRole } from "@/types";

export type FloatingPingBurst = PingAnimationData;

type InteractionKey = keyof typeof interactionsSpec.interactions;
type ParticleKey = keyof typeof interactionsSpec.particles.assets;

interface LiveAppearance {
  avatarMode: "original" | "wardrobe";
  equipped: EquippedOutfit;
}

interface ActionChoreography {
  interactionKey: InteractionKey | null;
  approachMs: number;
  senderPoseAfter: AvatarPose;
  receiverPoseAfter: AvatarPose;
  senderExprAfter: MascotExpression;
  receiverExprAfter: MascotExpression;
  meetDistancePx: number;
  senderLeanDeg: number;
  receiverLeanDeg: number;
  replyButton: string;
  receiverReplyText: string;
  particles: ParticleKey[];
}

function getChoreography(label: string): ActionChoreography {
  switch (label) {
    case "Peluk":
      return {
        interactionKey: "peluk",
        approachMs: 800,
        senderPoseAfter: "peluk",
        receiverPoseAfter: "peluk",
        senderExprAfter: "02-love",
        receiverExprAfter: "05-shy",
        meetDistancePx: 14,
        senderLeanDeg: 6,
        receiverLeanDeg: -6,
        replyButton: "Balas Peluk",
        receiverReplyText: "Peluk balik erat-erat~",
        particles: ["heart", "lily-petal"],
      };
    case "Kangen":
      return {
        interactionKey: "kangen",
        approachMs: 780,
        senderPoseAfter: "kangen",
        receiverPoseAfter: "kangen",
        senderExprAfter: "03-kangen",
        receiverExprAfter: "05-shy",
        meetDistancePx: 34,
        senderLeanDeg: 3,
        receiverLeanDeg: -3,
        replyButton: "Kangen juga!",
        receiverReplyText: "Aww kangen banget juga!",
        particles: ["heart", "lily-petal"],
      };
    case "Sayang":
      return {
        interactionKey: "sayang",
        approachMs: 820,
        senderPoseAfter: "sayang",
        receiverPoseAfter: "sayang",
        senderExprAfter: "12-kiss",
        receiverExprAfter: "02-love",
        meetDistancePx: 28,
        senderLeanDeg: 4,
        receiverLeanDeg: -4,
        replyButton: "Sayang balik!",
        receiverReplyText: "Sayang kamu banget!",
        particles: ["heart"],
      };
    case "Semangat":
      return {
        interactionKey: "semangat",
        approachMs: 760,
        senderPoseAfter: "semangat",
        receiverPoseAfter: "semangat",
        senderExprAfter: "09-excited",
        receiverExprAfter: "09-excited",
        meetDistancePx: 40,
        senderLeanDeg: 0,
        receiverLeanDeg: 0,
        replyButton: "Siap semangat!",
        receiverReplyText: "Makasih, jadi semangat lagi!",
        particles: ["sparkle"],
      };
    case "Hehe":
      return {
        interactionKey: "hehe",
        approachMs: 780,
        senderPoseAfter: "hehe",
        receiverPoseAfter: "hehe",
        senderExprAfter: "16-silly",
        receiverExprAfter: "04-laugh",
        meetDistancePx: 32,
        senderLeanDeg: 4,
        receiverLeanDeg: -4,
        replyButton: "Hihi iseng!",
        receiverReplyText: "Hihi geli tau~",
        particles: ["music-note", "sparkle"],
      };
    case "Istirahat":
      return {
        interactionKey: "istirahat",
        approachMs: 900,
        senderPoseAfter: "istirahat",
        receiverPoseAfter: "istirahat",
        senderExprAfter: "10-sleepy",
        receiverExprAfter: "10-sleepy",
        meetDistancePx: 22,
        senderLeanDeg: 2,
        receiverLeanDeg: -2,
        replyButton: "Siap istirahat",
        receiverReplyText: "Oke, kamu juga istirahat ya~",
        particles: ["zzz"],
      };
    default:
      return {
        interactionKey: null,
        approachMs: 850,
        senderPoseAfter: "wave",
        receiverPoseAfter: "idle",
        senderExprAfter: "02-love",
        receiverExprAfter: "01-happy",
        meetDistancePx: 36,
        senderLeanDeg: 4,
        receiverLeanDeg: -4,
        replyButton: "Balas!",
        receiverReplyText: "Makasih ya!",
        particles: ["heart"],
      };
  }
}

function CharacterActor({
  role,
  appearance,
  pose,
  expression,
  flipLeft,
}: {
  role: MascotRole;
  appearance: LiveAppearance | null;
  pose: AvatarPose;
  expression: MascotExpression;
  flipLeft: boolean;
}) {
  if (appearance?.avatarMode === "wardrobe") {
    return (
      <div className="w-[82px] sm:w-[94px]">
        <LayeredAvatar
          equipped={appearance.equipped}
          role={role}
          overrideExpressionId={mapExpressionToWardrobeId(expression, role)}
          pose={pose}
          flipLeft={flipLeft}
          showShadow
          size="sm"
          className="!w-full"
        />
      </div>
    );
  }

  const fallbackShimejiPose =
    pose === "kangen" || pose === "sayang" || pose === "hehe"
      ? "wave"
      : pose === "semangat"
        ? "jump"
        : pose === "istirahat"
          ? "sit"
          : pose === "peluk"
            ? "express"
            : pose;

  return (
    <ShimejiSpriteCanvas
      role={role}
      expression={expression}
      pose={fallbackShimejiPose}
      facing={flipLeft ? "left" : "right"}
      size={84}
    />
  );
}

/**
 * Plays the dedicated 600x400 3-frame pixel-art couple interaction sprite from
 * `public/mascot/animations/interactions/interactions.json` when both partners
 * are in Original avatar mode.
 */
function CoupleInteractionSprite({
  interactionKey,
  flipHorizontal,
}: {
  interactionKey: InteractionKey;
  flipHorizontal: boolean;
}) {
  const spec = interactionsSpec.interactions[interactionKey];
  const [frameIdx, setFrameIdx] = useState(0);

  useEffect(() => {
    setFrameIdx(0);
    // Preload all frames immediately for 0ms flicker
    spec.frames.forEach((src) => {
      const img = new Image();
      img.src = `${src}?v=${interactionsSpec.version}`;
    });

    const intervalMs = Math.max(120, Math.round(1000 / Math.max(1, spec.fps)));
    const timer = window.setInterval(() => {
      setFrameIdx((prev) => {
        if (prev + 1 >= spec.frames.length) {
          return spec.loop ? 0 : prev;
        }
        return prev + 1;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [interactionKey, spec.fps, spec.frames, spec.loop]);

  const currentSrc = `${spec.frames[frameIdx] || spec.frames[0]}?v=${interactionsSpec.version}`;

  return (
    <motion.div
      initial={{ opacity: 0.7, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="relative flex items-end justify-center"
    >
      <img
        src={currentSrc}
        alt={spec.label}
        draggable={false}
        style={{
          imageRendering: "pixelated",
          transform: flipHorizontal ? "scaleX(-1)" : undefined,
        }}
        className="pixelated h-[126px] w-[189px] object-contain drop-shadow-[0_10px_18px_rgba(24,22,23,0.14)] sm:h-[144px] sm:w-[216px]"
      />
    </motion.div>
  );
}

export function FloatingEmojiShower({
  burst,
  senderAppearance,
  receiverAppearance,
  onReply,
  onDismiss,
}: {
  burst: FloatingPingBurst | null;
  senderAppearance?: LiveAppearance | null;
  receiverAppearance?: LiveAppearance | null;
  onReply?: (burst: FloatingPingBurst) => void;
  onDismiss?: () => void;
}) {
  const [phase, setPhase] = useState<"approach" | "action" | "replied">("approach");

  useEffect(() => {
    if (!burst) return;
    setPhase("approach");
    const choreo = getChoreography(burst.label);
    const t = window.setTimeout(() => {
      setPhase("action");
    }, choreo.approachMs);
    return () => window.clearTimeout(t);
  }, [burst]);

  if (!burst) return null;

  const choreo = getChoreography(burst.label);
  const isArrived = phase === "action" || phase === "replied";

  const bothOriginal =
    (senderAppearance?.avatarMode ?? "original") === "original" &&
    (receiverAppearance?.avatarMode ?? "original") === "original";
  const showSpecialCoupleScene =
    isArrived && bothOriginal && choreo.interactionKey !== null;

  const senderPose: AvatarPose = isArrived ? choreo.senderPoseAfter : "walk";
  const receiverPose: AvatarPose =
    phase === "replied"
      ? "jump"
      : isArrived
        ? choreo.receiverPoseAfter
        : "idle";
  const senderExpr: MascotExpression = isArrived
    ? choreo.senderExprAfter
    : burst.expression;
  const receiverExpr: MascotExpression = isArrived
    ? choreo.receiverExprAfter
    : "08-surprised";

  return (
    <AnimatePresence>
      <div
        key={burst.id}
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center justify-end overflow-visible px-4 md:bottom-5"
      >
        {/* Unboxed Transparent Live Floor Interaction Stage */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 18 }}
          className="relative flex items-end justify-center"
          style={{ width: "min(360px, 94vw)", height: 175 }}
        >
          {/* Real 80x80 Pixel-Art Rising Particles — framed cleanly on left & right sides (never covering heads/text!) */}
          {isArrived &&
            [-84, -60, 60, 84].map((xOffset, i) => {
              const pKey = choreo.particles[i % choreo.particles.length];
              const pSrc = `${interactionsSpec.particles.assets[pKey]}?v=${interactionsSpec.version}`;
              return (
                <motion.img
                  key={`fx-${burst.id}-${i}`}
                  src={pSrc}
                  alt=""
                  draggable={false}
                  initial={{
                    opacity: 0,
                    y: -28,
                    x: xOffset,
                    scale: 0.6,
                  }}
                  animate={{
                    opacity: [0, 0.9, 0.85, 0],
                    y: [-28, -96 - (i % 2) * 16],
                    scale: [0.65, 1, 0.82],
                  }}
                  transition={{
                    duration: 1.75,
                    delay: i * 0.28,
                    repeat: 2,
                    ease: "easeOut",
                  }}
                  style={{ imageRendering: "pixelated" }}
                  className="pixelated pointer-events-none absolute bottom-10 left-1/2 z-30 h-5 w-5 -translate-x-1/2 object-contain"
                />
              );
            })}

          {showSpecialCoupleScene && choreo.interactionKey ? (
            /* Option 2: Dedicated 600x400 Couple Interaction Scene (Original Him & Her) */
            <div className="relative z-20 flex max-w-full flex-col items-center">
              <div className="mb-2 flex max-w-[92vw] flex-wrap items-center justify-center gap-1.5">
                <span className="pill-white px-3 py-0.5 text-[10px] font-bold text-[#181617]">
                  {burst.senderName}: {burst.label}!
                </span>
                <span className="pill-well-lily px-3 py-0.5 text-[10px] font-bold text-[#7a354a]">
                  {phase === "replied"
                    ? "Terkirim balik!"
                    : choreo.receiverReplyText}
                </span>
              </div>
              <CoupleInteractionSprite
                interactionKey={choreo.interactionKey}
                flipHorizontal={burst.senderRole === "her"}
              />
            </div>
          ) : (
            /* Option 1: Modular Wardrobe v8.0.0 Pose Clips (or Approach Run) */
            <>
              <motion.div
                initial={{ x: -135, rotate: 0 }}
                animate={
                  isArrived
                    ? {
                        x: -choreo.meetDistancePx,
                        rotate: choreo.senderLeanDeg,
                      }
                    : { x: -choreo.meetDistancePx, rotate: 0 }
                }
                transition={
                  isArrived
                    ? { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
                    : { duration: choreo.approachMs / 1000, ease: "linear" }
                }
                className="relative z-20 flex flex-col items-center"
              >
                <span className="pill-white mb-1 px-2.5 py-0.5 text-[10px] font-bold text-[#181617]">
                  {burst.senderName}: {burst.label}!
                </span>
                <CharacterActor
                  role={burst.senderRole}
                  appearance={senderAppearance || null}
                  pose={senderPose}
                  expression={senderExpr}
                  flipLeft={false}
                />
              </motion.div>

              <motion.div
                animate={
                  isArrived
                    ? {
                        x: choreo.meetDistancePx,
                        rotate: choreo.receiverLeanDeg,
                        y: phase === "replied" ? [0, -12, 0] : 0,
                      }
                    : { x: 56, rotate: 0 }
                }
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 flex flex-col items-center"
              >
                <span className="pill-well-lily mb-1 whitespace-nowrap px-2.5 py-0.5 text-[10px] font-bold text-[#7a354a]">
                  {phase === "replied"
                    ? "Terkirim balik!"
                    : isArrived
                      ? choreo.receiverReplyText
                      : "Eh?!"}
                </span>
                <CharacterActor
                  role={burst.receiverRole}
                  appearance={receiverAppearance || null}
                  pose={receiverPose}
                  expression={receiverExpr}
                  flipLeft={true}
                />
              </motion.div>
            </>
          )}
        </motion.div>

        {/* Soft Tactile Interactive Reply Pill */}
        {isArrived && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="pointer-events-auto mt-1.5 flex items-center gap-1.5 rounded-full border border-[#efeae4] bg-white/95 p-1.5 shadow-[0_10px_28px_rgba(24,22,23,0.12)] backdrop-blur-md"
          >
            {onReply && phase !== "replied" && (
              <button
                type="button"
                onClick={() => {
                  setPhase("replied");
                  onReply(burst);
                }}
                className="pill-lily inline-flex items-center gap-1.5 px-4 py-1.5 text-[11px]"
              >
                {burst.label === "Semangat" ? (
                  <Sparkles className="h-3 w-3" />
                ) : (
                  <Heart className="h-3 w-3" />
                )}
                {choreo.replyButton}
              </button>
            )}
            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Tutup animasi"
                className="pill-white inline-flex h-7 w-7 items-center justify-center text-[#5f5b58] hover:text-[#181617]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </motion.div>
        )}
      </div>
    </AnimatePresence>
  );
}
