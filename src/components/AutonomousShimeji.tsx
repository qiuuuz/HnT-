"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useCouple } from "@/components/CoupleContext";
import { LayeredAvatar } from "@/components/LayeredAvatar";
import { ShimejiSpriteCanvas } from "@/components/ShimejiSpriteCanvas";
import { mapExpressionToWardrobeId } from "@/lib/wardrobe";
import {
  createInitialShimejiState,
  getPoseForAction,
  stepShimejiPhysics,
  type PlatformRect,
  type ShimejiPageContext,
  type ShimejiPose,
  type ShimejiState,
  type ViewportBounds,
} from "@/lib/shimeji-state";
import type { MascotExpression } from "@/types";

const SPRITE_SIZE = 76;
const CANVAS_BOX = SPRITE_SIZE + 24;

function getNavbarBottom(): number {
  if (typeof document === "undefined") return 112;
  const header = document.querySelector("header");
  if (!header) return 112;
  // Add 28px clearance for the speech bubble so the head & bubble NEVER clip behind the sticky navbar
  return Math.max(96, Math.ceil(header.getBoundingClientRect().bottom) + 28);
}

/**
 * Scans live visible webpage elements BELOW the navbar (cards, counter boxes, note cards, photo cards)
 * so the character interacts with page content but NEVER climbs onto or covers the top navbar.
 */
function scanDomPlatforms(minTop: number): PlatformRect[] {
  if (typeof document === "undefined") return [];

  const selector = [
    "[data-shimeji-platform]",
    "main .clay-surface",
    "main article",
  ].join(", ");

  const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
  const platforms: PlatformRect[] = [];
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  nodes.forEach((el, idx) => {
    const rect = el.getBoundingClientRect();
    // Skip hidden, tiny, off-screen, or platforms where standing on top would clip the character/bubble behind the navbar
    if (
      rect.width < 64 ||
      rect.height < 28 ||
      rect.top < minTop + CANVAS_BOX ||
      rect.top > vh - 20 ||
      rect.right < 20 ||
      rect.left > vw - 20
    ) {
      return;
    }

    const id = el.dataset.shimejiPlatform || `dom-plat-${idx}`;
    platforms.push({
      id,
      left: Math.max(0, rect.left),
      right: Math.min(vw, rect.right),
      top: rect.top,
      bottom: rect.bottom,
    });
  });

  return platforms;
}

export function AutonomousShimeji() {
  const { profile, myWardrobe, wardrobeReady, isPingAnimating } = useCouple();
  const pathname = usePathname();
  const pageContext: ShimejiPageContext =
    pathname === "/catatan"
      ? "notes"
      : pathname === "/galeri"
        ? "gallery"
        : "home";
  const pageContextRef = useRef<ShimejiPageContext>(pageContext);
  pageContextRef.current = pageContext;

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<ShimejiState | null>(null);
  const platformsRef = useRef<PlatformRect[]>([]);
  const draggingRef = useRef(false);
  const dragOffsetRef = useRef({ x: 0, y: 0 });

  const [renderMeta, setRenderMeta] = useState<{
    pose: ShimejiPose;
    expression: MascotExpression;
    facing: "left" | "right";
    climbWall?: "left" | "right";
    bubble: string | null;
    mounted: boolean;
  }>({
    pose: "walk",
    expression: "01-happy",
    facing: "right",
    bubble: null,
    mounted: false,
  });

  useEffect(() => {
    function getBounds(): ViewportBounds {
      const isMobile = window.innerWidth < 768;
      return {
        width: window.innerWidth,
        height: window.innerHeight,
        spriteWidth: CANVAS_BOX,
        spriteHeight: CANVAS_BOX,
        floorOffset: isMobile ? 68 : 4,
        topMargin: getNavbarBottom(),
        pageContext: pageContextRef.current,
      };
    }

    const initialBounds = getBounds();
    platformsRef.current = scanDomPlatforms(initialBounds.topMargin);
    const initial = createInitialShimejiState(initialBounds, platformsRef.current);
    stateRef.current = initial;

    if (wrapperRef.current) {
      wrapperRef.current.style.transform = `translate3d(${initial.x}px, ${initial.y}px, 0)`;
    }

    setRenderMeta({
      pose: getPoseForAction(initial.action),
      expression: initial.expression,
      facing: initial.facing,
      climbWall:
        initial.action === "climb_left"
          ? "left"
          : initial.action === "climb_right"
            ? "right"
            : undefined,
      bubble: initial.bubble,
      mounted: true,
    });

    let rafId = 0;
    let lastMs = performance.now();
    let lastScanMs = performance.now();

    function tick(now: number) {
      rafId = window.requestAnimationFrame(tick);
      const dt = (now - lastMs) / 1000;
      lastMs = now;

      // Refresh DOM platform rects ~4x/sec (and immediately on scroll)
      if (now - lastScanMs > 250) {
        platformsRef.current = scanDomPlatforms(getNavbarBottom());
        lastScanMs = now;
      }

      const curr = stateRef.current;
      if (!curr || draggingRef.current) return;

      const bounds = getBounds();
      const next = stepShimejiPhysics(curr, dt, bounds, platformsRef.current);
      stateRef.current = next;

      if (wrapperRef.current) {
        wrapperRef.current.style.transform = `translate3d(${next.x.toFixed(1)}px, ${next.y.toFixed(1)}px, 0)`;
      }

      const nextPose = getPoseForAction(next.action, next.vy);
      const nextWall =
        next.action === "climb_left"
          ? "left"
          : next.action === "climb_right"
            ? "right"
            : undefined;

      setRenderMeta((prev) => {
        if (
          prev.pose === nextPose &&
          prev.expression === next.expression &&
          prev.facing === next.facing &&
          prev.climbWall === nextWall &&
          prev.bubble === next.bubble
        ) {
          return prev;
        }
        return {
          pose: nextPose,
          expression: next.expression,
          facing: next.facing,
          climbWall: nextWall,
          bubble: next.bubble,
          mounted: true,
        };
      });
    }

    rafId = window.requestAnimationFrame(tick);

    function handleScrollOrResize() {
      platformsRef.current = scanDomPlatforms(getNavbarBottom());
    }

    function onPointerMove(e: PointerEvent) {
      if (!draggingRef.current || !stateRef.current || !wrapperRef.current) return;
      const minY = getNavbarBottom();
      const nx = e.clientX - dragOffsetRef.current.x;
      const ny = Math.max(minY, e.clientY - dragOffsetRef.current.y);
      stateRef.current.x = nx;
      stateRef.current.y = ny;
      wrapperRef.current.style.transform = `translate3d(${nx}px, ${ny}px, 0)`;
    }

    function onPointerUp() {
      if (!draggingRef.current || !stateRef.current) return;
      draggingRef.current = false;
      platformsRef.current = scanDomPlatforms(getNavbarBottom());
      stateRef.current = {
        ...stateRef.current,
        vx: 0,
        vy: 0,
        action: "fall",
        climbDir: 0,
        surfaceId: "air",
        expression: "08-surprised",
        bubble: "Waaa~",
        timer: 2.0,
      };
    }

    window.addEventListener("scroll", handleScrollOrResize, { passive: true });
    window.addEventListener("resize", handleScrollOrResize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleScrollOrResize);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  function handleGrab(e: React.PointerEvent<HTMLDivElement>) {
    if (!stateRef.current) return;
    draggingRef.current = true;
    dragOffsetRef.current = {
      x: e.clientX - stateRef.current.x,
      y: e.clientY - stateRef.current.y,
    };
    setRenderMeta((prev) => ({
      ...prev,
      pose: "jump",
      expression: "08-surprised",
      bubble: "Eh diangkat!",
    }));
  }

  return (
    <div
      ref={wrapperRef}
      onPointerDown={handleGrab}
      title={`${profile.name} — bisa jalan, panjat kartu, & diangkat!`}
      className={`fixed left-0 top-0 z-20 cursor-grab touch-none select-none transition-opacity duration-200 active:cursor-grabbing ${
        renderMeta.mounted && wardrobeReady && !isPingAnimating
          ? "opacity-100"
          : "pointer-events-none opacity-0"
      }`}
      style={{ willChange: "transform" }}
    >
      <div className="relative flex flex-col items-center">
        <AnimatePresence>
          {renderMeta.bubble && (
            <motion.div
              key={renderMeta.bubble}
              initial={{ opacity: 0, y: 6, scale: 0.88 }}
              animate={{ opacity: 1, y: -2, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.9 }}
              className="pointer-events-none absolute -top-6 whitespace-nowrap rounded-full border border-[#efeae4] bg-white/95 px-3 py-0.5 text-[10px] font-semibold text-[#181617] shadow-xs"
            >
              {renderMeta.bubble}
            </motion.div>
          )}
        </AnimatePresence>

        {myWardrobe?.avatarMode === "wardrobe" ? (
          <div style={{ width: SPRITE_SIZE }}>
            <LayeredAvatar
              equipped={myWardrobe.equipped}
              role={profile.role}
              overrideExpressionId={mapExpressionToWardrobeId(
                renderMeta.expression,
                profile.role
              )}
              pose={renderMeta.pose}
              climbWall={renderMeta.climbWall}
              flipLeft={renderMeta.facing === "left"}
              showShadow
              size="sm"
              className="!w-full"
            />
          </div>
        ) : (
          <ShimejiSpriteCanvas
            role={profile.role}
            expression={renderMeta.expression}
            pose={renderMeta.pose}
            facing={renderMeta.facing}
            climbWall={renderMeta.climbWall}
            size={SPRITE_SIZE}
          />
        )}
      </div>
    </div>
  );
}
