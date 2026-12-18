"use client";

import { useEffect, useRef } from "react";
import type { ShimejiPose } from "@/lib/shimeji-state";
import type { MascotExpression, MascotRole } from "@/types";

interface ShimejiSpriteCanvasProps {
  role: MascotRole;
  expression: MascotExpression;
  pose: ShimejiPose;
  facing: "left" | "right";
  climbWall?: "left" | "right";
  size?: number;
}

const ACTION_FILES = [
  "01-idle",
  "02-blink",
  "03-walk-1",
  "04-walk-2",
  "05-walk-3",
  "06-walk-4",
  "07-jump",
  "08-fall",
  "09-climb-1",
  "10-climb-2",
  "11-wave-1",
  "12-wave-2",
  "13-sit",
] as const;

type ActionFile = (typeof ACTION_FILES)[number];

const imageCache = new Map<string, HTMLImageElement>();

function preloadImage(src: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(src);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Renders the user's real 13 hand-crafted Growtopia-style animation frames
 * (`01-idle` .. `13-sit`) for movement/actions, and seamlessly displays the
 * 20 custom expression PNGs during `express` and `sleep` poses.
 */
export function ShimejiSpriteCanvas({
  role,
  expression,
  pose,
  facing,
  climbWall,
  size = 78,
}: ShimejiSpriteCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const roleRef = useRef(role);
  const expressionRef = useRef(expression);
  const poseRef = useRef(pose);
  const facingRef = useRef(facing);
  const climbWallRef = useRef(climbWall);

  roleRef.current = role;
  expressionRef.current = expression;
  poseRef.current = pose;
  facingRef.current = facing;
  climbWallRef.current = climbWall;

  // Preload all 13 real action frames for the active role so frame swaps are instant (0 flicker)
  useEffect(() => {
    ACTION_FILES.forEach((name) => {
      preloadImage(`/mascot/animations/${role}/${name}.png?v=3`).catch(() => {});
    });
  }, [role]);

  // Preload the current expression sprite
  useEffect(() => {
    preloadImage(`/mascot/${role}/${expression}.png?v=3`).catch(() => {});
  }, [role, expression]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const canvasW = size + 24;
    const canvasH = size + 24;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(canvasW * dpr);
    canvas.height = Math.floor(canvasH * dpr);
    canvas.style.width = `${canvasW}px`;
    canvas.style.height = `${canvasH}px`;

    let rafId = 0;
    const startMs = performance.now();

    function pickFrameSrc(nowSec: number): {
      src: string;
      bobY: number;
      scaleX: number;
      scaleY: number;
      tilt: number;
    } {
      const r = roleRef.current;
      const p = poseRef.current;
      const exp = expressionRef.current;

      const actionUrl = (name: ActionFile) =>
        `/mascot/animations/${r}/${name}.png?v=3`;

      switch (p) {
        case "walk": {
          const walkFrames: ActionFile[] = [
            "03-walk-1",
            "04-walk-2",
            "05-walk-3",
            "06-walk-4",
          ];
          const idx = Math.floor(nowSec * 8.5) % walkFrames.length;
          // Gentle sine stride bob synced with walk cadence
          const bobY = -Math.abs(Math.sin(nowSec * 8.5 * Math.PI * 0.5)) * 2.2;
          return { src: actionUrl(walkFrames[idx]), bobY, scaleX: 1, scaleY: 1, tilt: 0 };
        }
        case "climb": {
          const idx = Math.floor(nowSec * 5.2) % 2;
          const file: ActionFile = idx === 0 ? "09-climb-1" : "10-climb-2";
          const bobY = Math.sin(nowSec * 5.2 * Math.PI) * 1.4;
          return { src: actionUrl(file), bobY, scaleX: 1, scaleY: 1, tilt: 0.04 };
        }
        case "jump":
          return {
            src: actionUrl("07-jump"),
            bobY: 0,
            scaleX: 0.96,
            scaleY: 1.05,
            tilt: 0,
          };
        case "fall":
          return {
            src: actionUrl("08-fall"),
            bobY: 0,
            scaleX: 1.03,
            scaleY: 0.97,
            tilt: 0,
          };
        case "wave": {
          const idx = Math.floor(nowSec * 5.2) % 2;
          const file: ActionFile = idx === 0 ? "11-wave-1" : "12-wave-2";
          // Feet stay firmly planted; lively subtle torso sway & breath
          const breath = Math.sin(nowSec * 4.2) * 0.018;
          const tilt = Math.sin(nowSec * 5.2) * 0.025;
          return {
            src: actionUrl(file),
            bobY: 0,
            scaleX: 1 - breath * 0.5,
            scaleY: 1 + breath,
            tilt,
          };
        }
        case "sit": {
          // Grounded sitting: calm slow breathing anchored at seat, zero floating
          const breath = (Math.sin(nowSec * 2.0) * 0.5 + 0.5) * 0.024;
          return {
            src: actionUrl("13-sit"),
            bobY: 0,
            scaleX: 1 + breath * 0.45,
            scaleY: 1 - breath * 0.6,
            tilt: 0,
          };
        }
        case "sleep": {
          // Deep slow sleep breathing anchored at bottom (never floats)
          const breath = (Math.sin(nowSec * 1.45) * 0.5 + 0.5) * 0.032;
          return {
            src: `/mascot/${r}/10-sleepy.png?v=3`,
            bobY: 2,
            scaleX: 1 + breath * 0.7,
            scaleY: 1 - breath * 0.8,
            tilt: 0.035,
          };
        }
        case "express": {
          // Grounded expressive breathing & subtle happy pulse (feet planted)
          const breath = (Math.sin(nowSec * 3.0) * 0.5 + 0.5) * 0.028;
          return {
            src: `/mascot/${r}/${exp}.png?v=3`,
            bobY: 0,
            scaleX: 1 - breath * 0.4,
            scaleY: 1 + breath,
            tilt: Math.sin(nowSec * 1.6) * 0.018,
          };
        }
        default: {
          // Grounded living idle: feet 100% planted (bobY = 0), organic breathing,
          // natural single & double blink rhythm, and occasional gentle curious lean
          const blinkCycle = nowSec % 7.4;
          const isBlinking =
            (blinkCycle > 2.6 && blinkCycle < 2.74) ||
            (blinkCycle > 5.9 && blinkCycle < 6.02) ||
            (blinkCycle > 6.14 && blinkCycle < 6.26);
          const file: ActionFile = isBlinking ? "02-blink" : "01-idle";

          // Asymmetric organic breathing (anchored at feet -> never floats!)
          const breathPhase = (Math.sin(nowSec * 2.1) * 0.5 + 0.5);
          const breath = Math.pow(breathPhase, 1.35) * 0.028;

          // Occasional subtle curious head/body tilt every ~9s
          const tiltCycle = nowSec % 9.2;
          let tilt = 0;
          if (tiltCycle > 3.6 && tiltCycle < 5.0) {
            tilt = Math.sin(((tiltCycle - 3.6) / 1.4) * Math.PI) * 0.032;
          }

          return {
            src: actionUrl(file),
            bobY: 0,
            scaleX: 1 - breath * 0.45,
            scaleY: 1 + breath,
            tilt,
          };
        }
      }
    }

    function render(now: number) {
      rafId = window.requestAnimationFrame(render);
      if (!ctx) return;

      const nowSec = (now - startMs) / 1000;
      const frame = pickFrameSrc(nowSec);
      const img =
        imageCache.get(frame.src) ||
        imageCache.get(`/mascot/animations/${roleRef.current}/01-idle.png?v=3`);

      if (!img || !img.complete || img.naturalWidth === 0) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvasW, canvasH);
      ctx.imageSmoothingEnabled = false;

      const scale = size / img.naturalHeight;
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;

      const shouldFlip =
        poseRef.current === "climb"
          ? climbWallRef.current === "left"
          : facingRef.current === "left";

      ctx.save();
      // Anchor at bottom-center (feet) so squash/stretch & bounce feel grounded!
      ctx.translate(canvasW * 0.5, canvasH - 8 + frame.bobY);
      if (shouldFlip) ctx.scale(-1, 1);
      ctx.scale(frame.scaleX, frame.scaleY);
      if (frame.tilt) ctx.rotate(frame.tilt);

      ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();
    }

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      className="pixelated block drop-shadow-[0_6px_10px_rgba(17,17,17,0.16)]"
    />
  );
}
