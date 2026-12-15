"use client";

import { useEffect, useRef } from "react";
import { useScroll, useSpring } from "motion/react";
import { computeLilyAsciiGrid } from "@/lib/lily3d-ascii";

interface LilyAscii3DCanvasProps {
  /** "hero" = crisp high-density 3D ASCII bouquet on Homepage; "backdrop" = softer background on inner pages */
  variant?: "hero" | "backdrop";
  onProgressChange?: (progress: number) => void;
}

export function LilyAscii3DCanvas({
  variant = "backdrop",
  onProgressChange,
}: LilyAscii3DCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 60,
    damping: 22,
    mass: 0.5,
  });

  const progressRef = useRef(0);
  const callbackRef = useRef(onProgressChange);
  callbackRef.current = onProgressChange;

  useEffect(() => {
    const unsub = smoothProgress.on("change", (latest) => {
      progressRef.current = latest;
      callbackRef.current?.(latest);
    });
    return () => unsub();
  }, [smoothProgress]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let cols = 120;
    let rows = 68;
    let cellW = 6;
    let cellH = 10;
    let fontSize = 9;

    function resize() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Tight, fine-grained micro-ASCII grid for lush embroidered lily petals
      const isMobile = width < 640;
      fontSize = isMobile ? 8 : 9.5;
      cellW = isMobile ? 5.2 : 6.0;
      cellH = isMobile ? 8.8 : 10.2;
      cols = Math.max(70, Math.min(200, Math.floor(width / cellW)));
      rows = Math.max(48, Math.min(105, Math.floor(height / cellH)));
    }

    resize();
    window.addEventListener("resize", resize);

    const startTime = performance.now();
    let lastDraw = 0;

    function frame(now: number) {
      rafId = window.requestAnimationFrame(frame);
      if (now - lastDraw < 34) return;
      lastDraw = now;
      if (!ctx) return;

      const timeSec = (now - startTime) / 1000;
      const grid = computeLilyAsciiGrid({
        cols,
        rows,
        progress: progressRef.current,
        timeSec,
      });

      ctx.clearRect(0, 0, width, height);
      ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
      ctx.textBaseline = "top";

      const offsetX = Math.floor((width - cols * cellW) / 2);
      const offsetY = Math.floor((height - rows * cellH) / 2);

      for (let y = 0; y < rows; y++) {
        const rowBase = y * cols;
        const drawY = offsetY + y * cellH;
        for (let x = 0; x < cols; x++) {
          const cell = grid[rowBase + x];
          if (!cell) continue;
          ctx.fillStyle = cell.color;
          ctx.fillText(cell.char, offsetX + x * cellW, drawY);
        }
      }
    }

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 select-none ${
        variant === "hero" ? "z-0 opacity-95" : "-z-10 opacity-40"
      }`}
    />
  );
}
