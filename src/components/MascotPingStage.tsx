"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { useCouple } from "@/components/CoupleContext";
import { LayeredAvatar } from "@/components/LayeredAvatar";
import { mapExpressionToWardrobeId } from "@/lib/wardrobe";
import type { MascotExpression, MascotRole } from "@/types";

export interface PingAnimationData {
  id: string;
  senderRole: MascotRole;
  senderName: string;
  receiverRole: MascotRole;
  receiverName: string;
  emoji: string;
  label: string;
  expression: MascotExpression;
}

const REACTION_TEXT: Record<string, string> = {
  Kangen: "Aww kangen juga! 🥺💗",
  Sayang: "Sayang kamu juga! 💗",
  Peluk: "Peluk balik erat-erat~ 🌸",
  Semangat: "Makasih, makin semangat! ✨",
  Hehe: "Hihi geli tau~ 🤭",
  Istirahat: "Siap, kamu juga ya! 🌙",
};

export function MascotPingStage({
  animation,
  compact = false,
}: {
  animation: PingAnimationData;
  compact?: boolean;
}) {
  const { profile, myWardrobe, partnerWardrobe } = useCouple();
  const [phase, setPhase] = useState<"running" | "arrived">("running");

  const senderIsMe = animation.senderRole === profile.role;
  const senderWardrobe = senderIsMe ? myWardrobe : partnerWardrobe;
  const receiverWardrobe = senderIsMe ? partnerWardrobe : myWardrobe;

  useEffect(() => {
    setPhase("running");
    const timer = window.setTimeout(() => setPhase("arrived"), 900);
    return () => window.clearTimeout(timer);
  }, [animation.id]);

  const receiverExpression: MascotExpression =
    phase === "running" ? "08-surprised" : "02-love";

  const replyText =
    REACTION_TEXT[animation.label] || `Makasih ${animation.senderName}! 💗`;

  return (
    <div
      className={`relative overflow-hidden rounded-[1.75rem] border border-[#edd5dc] bg-[#fffdfc]/95 ${
        compact ? "px-4 py-4 shadow-lg" : "px-5 py-6"
      }`}
    >
      {/* Top caption */}
      <p className="text-center text-xs font-bold text-[#7c5660]">
        <span className="text-[#b86778]">{animation.senderName}</span> kirim{" "}
        <span>
          {animation.emoji} {animation.label}
        </span>{" "}
        ke <span className="text-[#5a755f]">{animation.receiverName}</span>!
      </p>

      {/* Animation Track: Character A -> Character B */}
      <div className="relative mx-auto mt-5 flex h-32 max-w-sm items-end justify-between px-4 sm:px-8">
        {/* Soft ground line */}
        <div className="pointer-events-none absolute inset-x-6 bottom-2 h-2 rounded-full bg-[#f4e4e8]" />

        {/* Character A (Sender) hops & runs toward Character B */}
        <motion.div
          key={`sender-${animation.id}`}
          initial={{ x: 0, y: 0 }}
          animate={{
            x: [0, 32, 68, 92, 82],
            y: [0, -16, 0, -14, 0],
            rotate: [0, 5, -3, 4, 0],
          }}
          transition={{ duration: 1.05, ease: "easeInOut" }}
          className="relative z-10 flex flex-col items-center"
        >
          <motion.span
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-1 rounded-full border border-[#edd5dc] bg-[#fdf2f5] px-2.5 py-0.5 text-[10px] font-bold text-[#9c5262]"
          >
            {animation.emoji} {animation.label}!
          </motion.span>
          {senderWardrobe?.avatarMode === "wardrobe" ? (
            <LayeredAvatar
              equipped={senderWardrobe.equipped}
              role={animation.senderRole}
              overrideExpressionId={mapExpressionToWardrobeId(
                animation.expression,
                animation.senderRole
              )}
              size="sm"
              className="drop-shadow-[0_6px_8px_rgba(126,82,92,0.16)]"
            />
          ) : (
            <img
              src={`/mascot/${animation.senderRole}/${animation.expression}.png`}
              alt={animation.senderName}
              className="pixelated h-20 w-auto drop-shadow-[0_6px_8px_rgba(126,82,92,0.16)]"
            />
          )}
          <span className="mt-1 text-[11px] font-bold text-[#6e5057]">
            {animation.senderName}
          </span>
        </motion.div>

        {/* Flying Emoji Trail from A to B */}
        {[0, 1, 2].map((i) => (
          <motion.span
            key={`trail-${animation.id}-${i}`}
            initial={{ opacity: 0, x: -75, y: -34, scale: 0.5 }}
            animate={{
              opacity: [0, 1, 1, 0],
              x: [-55, 0, 55],
              y: [-34, -56 - i * 8, -32],
              scale: [0.6, 1.2, 0.9],
            }}
            transition={{
              duration: 0.95,
              delay: i * 0.16,
              ease: "easeOut",
            }}
            className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 text-2xl"
          >
            {animation.emoji}
          </motion.span>
        ))}

        {/* Character B (Receiver) reacts when A arrives */}
        <motion.div
          key={`receiver-${animation.id}`}
          animate={
            phase === "arrived"
              ? {
                  y: [0, -16, 0, -6, 0],
                  scaleY: [1, 1.08, 0.94, 1],
                }
              : { y: [0, -3, 0] }
          }
          transition={{ duration: 0.6 }}
          className="relative z-10 flex flex-col items-center"
        >
          <motion.span
            initial={{ opacity: 0, y: 6 }}
            animate={
              phase === "arrived"
                ? { opacity: 1, y: 0 }
                : { opacity: 0.85, y: 0 }
            }
            className="mb-1 whitespace-nowrap rounded-full border border-[#d6e4d8] bg-[#eef5ef] px-2.5 py-0.5 text-[10px] font-bold text-[#526e57]"
          >
            {phase === "arrived" ? replyText : "Eh?!"}
          </motion.span>
          {receiverWardrobe?.avatarMode === "wardrobe" ? (
            <LayeredAvatar
              equipped={receiverWardrobe.equipped}
              role={animation.receiverRole}
              overrideExpressionId={mapExpressionToWardrobeId(
                receiverExpression,
                animation.receiverRole
              )}
              flipLeft
              size="sm"
              className="drop-shadow-[0_6px_8px_rgba(126,82,92,0.16)]"
            />
          ) : (
            <img
              src={`/mascot/${animation.receiverRole}/${receiverExpression}.png`}
              alt={animation.receiverName}
              className="pixelated h-20 w-auto drop-shadow-[0_6px_8px_rgba(126,82,92,0.16)]"
            />
          )}
          <span className="mt-1 text-[11px] font-bold text-[#6e5057]">
            {animation.receiverName}
          </span>
        </motion.div>
      </div>
    </div>
  );
}
