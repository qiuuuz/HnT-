"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Heart, Sparkles, X } from "lucide-react";
import { LayeredAvatar, type AvatarPose } from "@/components/LayeredAvatar";
import { ShimejiSpriteCanvas } from "@/components/ShimejiSpriteCanvas";
import { mapExpressionToWardrobeId, type EquippedOutfit } from "@/lib/wardrobe";
import type { PingAnimationData } from "@/components/MascotPingStage";
import type { MascotExpression, MascotRole } from "@/types";

export type FloatingPingBurst = PingAnimationData;

interface LiveAppearance {
  avatarMode: "original" | "wardrobe";
  equipped: EquippedOutfit;
}

interface ActionChoreography {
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
  floatingSymbol: string;
}

function getChoreography(label: string, emoji: string): ActionChoreography {
  switch (label) {
    case "Peluk":
      return {
        approachMs: 950,
        senderPoseAfter: "idle",
        receiverPoseAfter: "idle",
        senderExprAfter: "02-love",
        receiverExprAfter: "05-shy",
        meetDistancePx: 14, // Hug close together!
        senderLeanDeg: 10,
        receiverLeanDeg: -10,
        replyButton: "Balas Peluk",
        receiverReplyText: "Peluk balik erat-erat~",
        floatingSymbol: "🌸",
      };
    case "Kangen":
      return {
        approachMs: 850,
        senderPoseAfter: "wave",
        receiverPoseAfter: "jump",
        senderExprAfter: "03-kangen",
        receiverExprAfter: "05-shy",
        meetDistancePx: 42,
        senderLeanDeg: 4,
        receiverLeanDeg: -4,
        replyButton: "Kangen juga!",
        receiverReplyText: "Aww kangen banget juga!",
        floatingSymbol: "🥺",
      };
    case "Sayang":
      return {
        approachMs: 900,
        senderPoseAfter: "jump",
        receiverPoseAfter: "jump",
        senderExprAfter: "12-kiss",
        receiverExprAfter: "02-love",
        meetDistancePx: 32,
        senderLeanDeg: 6,
        receiverLeanDeg: -6,
        replyButton: "Sayang balik!",
        receiverReplyText: "Sayang kamu banget!",
        floatingSymbol: "💗",
      };
    case "Semangat":
      return {
        approachMs: 800,
        senderPoseAfter: "jump",
        receiverPoseAfter: "wave",
        senderExprAfter: "09-excited",
        receiverExprAfter: "09-excited",
        meetDistancePx: 48,
        senderLeanDeg: 0,
        receiverLeanDeg: 0,
        replyButton: "Siap semangat!",
        receiverReplyText: "Makasih, jadi semangat lagi!",
        floatingSymbol: "✨",
      };
    case "Hehe":
      return {
        approachMs: 850,
        senderPoseAfter: "wave",
        receiverPoseAfter: "jump",
        senderExprAfter: "16-silly",
        receiverExprAfter: "04-laugh",
        meetDistancePx: 36,
        senderLeanDeg: 7,
        receiverLeanDeg: 8,
        replyButton: "Hihi iseng!",
        receiverReplyText: "Hihi geli tau~",
        floatingSymbol: "🤭",
      };
    case "Istirahat":
      return {
        approachMs: 1050,
        senderPoseAfter: "sit",
        receiverPoseAfter: "sit",
        senderExprAfter: "10-sleepy",
        receiverExprAfter: "10-sleepy",
        meetDistancePx: 26,
        senderLeanDeg: 3,
        receiverLeanDeg: -3,
        replyButton: "Siap istirahat",
        receiverReplyText: "Oke, kamu juga istirahat ya~",
        floatingSymbol: "zZz",
      };
    default:
      return {
        approachMs: 900,
        senderPoseAfter: "wave",
        receiverPoseAfter: "idle",
        senderExprAfter: "02-love",
        receiverExprAfter: "01-happy",
        meetDistancePx: 38,
        senderLeanDeg: 4,
        receiverLeanDeg: -4,
        replyButton: "Balas!",
        receiverReplyText: "Makasih ya!",
        floatingSymbol: emoji || "💗",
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

  return (
    <ShimejiSpriteCanvas
      role={role}
      expression={expression}
      pose={pose}
      facing={flipLeft ? "left" : "right"}
      size={84}
    />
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
    const choreo = getChoreography(burst.label, burst.emoji);
    const t = window.setTimeout(() => {
      setPhase("action");
    }, choreo.approachMs);
    return () => window.clearTimeout(t);
  }, [burst]);

  if (!burst) return null;

  const choreo = getChoreography(burst.label, burst.emoji);
  const isArrived = phase === "action" || phase === "replied";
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
          style={{ width: 320, height: 155 }}
        >
          {/* Action-specific rising particles between the two characters */}
          {isArrived &&
            [0, 1, 2, 3].map((i) => (
              <motion.span
                key={`fx-${burst.id}-${i}`}
                initial={{ opacity: 0, y: -55, x: (i - 1.5) * 18, scale: 0.6 }}
                animate={{
                  opacity: [0, 1, 1, 0],
                  y: [-55, -110 - i * 12],
                  scale: [0.7, 1.15, 0.9],
                }}
                transition={{
                  duration: 1.5,
                  delay: i * 0.22,
                  repeat: Infinity,
                  ease: "easeOut",
                }}
                className="pointer-events-none absolute bottom-8 left-1/2 z-30 -translate-x-1/2 text-lg font-bold text-[#c76480]"
              >
                {choreo.floatingSymbol}
              </motion.span>
            ))}

          {/* Sender Character (runs in from left using real walk frames -> performs action!) */}
          <motion.div
            initial={{ x: -135, rotate: 0 }}
            animate={
              isArrived
                ? {
                    x: -choreo.meetDistancePx,
                    rotate:
                      burst.label === "Peluk"
                        ? [0, choreo.senderLeanDeg, choreo.senderLeanDeg - 3, choreo.senderLeanDeg]
                        : choreo.senderLeanDeg,
                    scaleX: burst.label === "Peluk" ? [1, 0.94, 1] : 1,
                  }
                : { x: -choreo.meetDistancePx, rotate: 0 }
            }
            transition={
              isArrived
                ? { duration: 0.55, ease: "easeInOut" }
                : { duration: choreo.approachMs / 1000, ease: "linear" }
            }
            className="relative z-20 flex flex-col items-center"
          >
            <span className="mb-1 rounded-full border border-[#f2dce3] bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#111111] shadow-xs">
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

          {/* Receiver Character (facing left toward sender -> reacts according to action!) */}
          <motion.div
            animate={
              isArrived
                ? {
                    x: choreo.meetDistancePx,
                    rotate:
                      burst.label === "Peluk"
                        ? [0, choreo.receiverLeanDeg, choreo.receiverLeanDeg + 3, choreo.receiverLeanDeg]
                        : choreo.receiverLeanDeg,
                    y:
                      phase === "replied"
                        ? [0, -14, 0]
                        : burst.label === "Semangat" || burst.label === "Sayang"
                          ? [0, -10, 0]
                          : 0,
                  }
                : { x: 56, rotate: 0 }
            }
            transition={{ duration: 0.5, ease: "easeInOut" }}
            className="relative z-10 flex flex-col items-center"
          >
            <span className="mb-1 whitespace-nowrap rounded-full border border-[#dce7de] bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#2f573a] shadow-xs">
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
        </motion.div>

        {/* Interactive Mini Action Bar (click to reply or dismiss, zero big box!) */}
        {isArrived && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="pointer-events-auto mt-1 flex items-center gap-1.5 rounded-full border border-[#e8e5df] bg-white/95 px-2 py-1 shadow-[0_8px_24px_rgba(17,17,17,0.12)] backdrop-blur-md"
          >
            {onReply && phase !== "replied" && (
              <button
                type="button"
                onClick={() => {
                  setPhase("replied");
                  onReply(burst);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#111111] px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#2a2a2a]"
              >
                {burst.label === "Semangat" ? (
                  <Sparkles className="h-3 w-3 text-[#f3c6d3]" />
                ) : (
                  <Heart className="h-3 w-3 text-[#f3c6d3]" />
                )}
                {choreo.replyButton}
              </button>
            )}
            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Tutup animasi"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#6e6a64] hover:bg-[#f5f3ee] hover:text-[#111111]"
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
