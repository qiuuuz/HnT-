import type { MascotExpression } from "@/types";

export type ShimejiAction =
  | "idle"
  | "walk"
  | "climb_left"
  | "climb_right"
  | "sit"
  | "wave"
  | "express"
  | "sleep"
  | "hop"
  | "fall";

export type ShimejiPose =
  | "idle"
  | "walk"
  | "climb"
  | "sit"
  | "wave"
  | "express"
  | "jump"
  | "fall"
  | "sleep";

export interface PlatformRect {
  id: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface ShimejiState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: "left" | "right";
  action: ShimejiAction;
  expression: MascotExpression;
  timer: number;
  climbDir: -1 | 0 | 1;
  bubble: string | null;
  /** ID of the DOM platform currently standing on or climbing ("floor" | "wall_left" | "wall_right" | platform.id) */
  surfaceId: string;
}

export type ShimejiPageContext = "home" | "notes" | "gallery";

export interface ViewportBounds {
  width: number;
  height: number;
  spriteWidth: number;
  spriteHeight: number;
  floorOffset: number;
  topMargin: number;
  pageContext?: ShimejiPageContext;
}

export function getPoseForAction(
  action: ShimejiAction,
  vy = 0
): ShimejiPose {
  switch (action) {
    case "walk":
      return "walk";
    case "climb_left":
    case "climb_right":
      return "climb";
    case "sit":
      return "sit";
    case "wave":
      return "wave";
    case "express":
      return "express";
    case "sleep":
      return "sleep";
    case "hop":
      return vy > 20 ? "fall" : "jump";
    case "fall":
      return "fall";
    default:
      return "idle";
  }
}

export function createInitialShimejiState(
  bounds: ViewportBounds,
  platforms: PlatformRect[] = []
): ShimejiState {
  // Start on top of the first visible platform if available, otherwise floor
  const starter = platforms.find(
    (p) => p.top > bounds.topMargin + 40 && p.right - p.left >= 180
  );
  if (starter) {
    return {
      x: Math.round(starter.left + (starter.right - starter.left) * 0.3),
      y: starter.top - bounds.spriteHeight + 8,
      vx: 58,
      vy: 0,
      facing: "right",
      action: "walk",
      expression: "01-happy",
      timer: 3.5,
      climbDir: 0,
      bubble: "Halo! Jalan-jalan ah~",
      surfaceId: starter.id,
    };
  }

  const floorY = bounds.height - bounds.spriteHeight - bounds.floorOffset;
  return {
    x: Math.max(16, Math.round(bounds.width * 0.25)),
    y: Math.max(bounds.topMargin, floorY),
    vx: 56,
    vy: 0,
    facing: "right",
    action: "walk",
    expression: "01-happy",
    timer: 3.6,
    climbDir: 0,
    bubble: null,
    surfaceId: "floor",
  };
}

function getFootCenterX(x: number, spriteWidth: number): number {
  return x + spriteWidth * 0.5;
}

function getFootY(y: number, spriteHeight: number): number {
  // Slight 8px visual feet inset inside canvas box
  return y + spriteHeight - 8;
}

function findStandingPlatform(
  x: number,
  y: number,
  bounds: ViewportBounds,
  platforms: PlatformRect[]
): PlatformRect | null {
  const cx = getFootCenterX(x, bounds.spriteWidth);
  const fy = getFootY(y, bounds.spriteHeight);
  for (const p of platforms) {
    if (cx >= p.left + 8 && cx <= p.right - 8 && Math.abs(fy - p.top) <= 10) {
      return p;
    }
  }
  return null;
}

function pickPageContextualReaction(
  page: ShimejiPageContext | undefined,
  rng: () => number
): { expression: MascotExpression; bubble: string } {
  if (page === "notes") {
    const options: { expression: MascotExpression; bubble: string }[] = [
      { expression: "01-happy", bubble: "Lagi baca catatan ini 📖" },
      { expression: "02-love", bubble: "Manis banget tulisannya 💗" },
      { expression: "03-kangen", bubble: "Kangen pas nulis ini 🥺" },
      { expression: "04-laugh", bubble: "Hehe lucu nih catatannya!" },
      { expression: "05-shy", bubble: "Hmm baca pelan-pelan~" },
      { expression: "11-wink", bubble: "Kode manis nih 😉" },
      { expression: "12-kiss", bubble: "Makasih catatannya 😘" },
      { expression: "14-confused", bubble: "Hmm maksudnya apa ya 🤔" },
      { expression: "15-hungry", bubble: "Catat list jajanan yuk 🍱" },
      { expression: "17-proud", bubble: "Rapi banget catatan kita!" },
      { expression: "20-bliss", bubble: "Seneng banget baca ini 🌸" },
    ];
    return options[Math.floor(rng() * options.length)];
  }

  if (page === "gallery") {
    const options: { expression: MascotExpression; bubble: string }[] = [
      { expression: "02-love", bubble: "Lucu banget foto ini! 📸" },
      { expression: "03-kangen", bubble: "Inget hari ini ga? 🥺💗" },
      { expression: "04-laugh", bubble: "Hehe ekspresi kita di sini!" },
      { expression: "08-surprised", bubble: "Wah momen favorit kita! ✨" },
      { expression: "11-wink", bubble: "Pose andalan kita 😉" },
      { expression: "12-kiss", bubble: "Gemes banget sih 😘" },
      { expression: "13-cool", bubble: "Aesthetic banget foto ini 😎" },
      { expression: "16-silly", bubble: "Haha pose kocak kita 😜" },
      { expression: "17-proud", bubble: "Album kita makin rame!" },
      { expression: "19-crying", bubble: "Terharu lihat kenangan ini 😭" },
      { expression: "20-bliss", bubble: "Simpan selamanya ya 🌸" },
    ];
    return options[Math.floor(rng() * options.length)];
  }

  const homeOptions: { expression: MascotExpression; bubble: string }[] = [
    { expression: "01-happy", bubble: "Hitung hari bareng~" },
    { expression: "02-love", bubble: "Duduk santai 💗" },
    { expression: "03-kangen", bubble: "Kirim kangen yuk 🥺" },
    { expression: "04-laugh", bubble: "Hihi seru banget!" },
    { expression: "05-shy", bubble: "Istirahat dulu~" },
    { expression: "11-wink", bubble: "Hai kamu 😉" },
    { expression: "12-kiss", bubble: "Kirim cium jauh 😘" },
    { expression: "13-cool", bubble: "Santai dulu ah 😎" },
    { expression: "15-hungry", bubble: "Udah makan belum? 🍱" },
    { expression: "16-silly", bubble: "Hehe iseng dikit 😜" },
    { expression: "18-nervous", bubble: "Tinggi juga ya kartu ini 😅" },
    { expression: "20-bliss", bubble: "Nyaman banget di sini 🌸" },
  ];
  return homeOptions[Math.floor(rng() * homeOptions.length)];
}

export function pickNextSurfaceAction(
  prev: ShimejiState,
  bounds: ViewportBounds,
  platforms: PlatformRect[],
  rng = Math.random
): ShimejiState {
  const r = rng();
  const nearLeft = prev.x <= 20;
  const nearRight = prev.x >= bounds.width - bounds.spriteWidth - 20;

  if (nearLeft && r < 0.5) {
    return {
      ...prev,
      x: 2,
      vx: 0,
      vy: 0,
      facing: "left",
      action: "climb_left",
      climbDir: -1,
      surfaceId: "wall_left",
      expression: rng() < 0.5 ? "09-excited" : "08-surprised",
      timer: 2.5 + rng() * 2.4,
      bubble: rng() < 0.45 ? "Panjat ah~" : null,
    };
  }

  if (nearRight && r < 0.5) {
    return {
      ...prev,
      x: Math.max(0, bounds.width - bounds.spriteWidth - 2),
      vx: 0,
      vy: 0,
      facing: "right",
      action: "climb_right",
      climbDir: -1,
      surfaceId: "wall_right",
      expression: rng() < 0.5 ? "09-excited" : "08-surprised",
      timer: 2.5 + rng() * 2.4,
      bubble: rng() < 0.45 ? "Naik ke atas~" : null,
    };
  }

  // Walk along current card/floor
  if (r < 0.44) {
    const plat = findStandingPlatform(prev.x, prev.y, bounds, platforms);
    const leftEdge = plat ? plat.left + 10 : 12;
    const rightEdge = plat
      ? plat.right - bounds.spriteWidth - 10
      : bounds.width - bounds.spriteWidth - 12;

    const goRight =
      prev.x <= leftEdge + 12
        ? true
        : prev.x >= rightEdge - 12
          ? false
          : rng() < 0.5;

    const speed = 46 + rng() * 32;
    const walkExps: MascotExpression[] = [
      "01-happy",
      "01-happy",
      "09-excited",
      "02-love",
      "03-kangen",
    ];
    return {
      ...prev,
      vx: goRight ? speed : -speed,
      vy: 0,
      facing: goRight ? "right" : "left",
      action: "walk",
      climbDir: 0,
      expression: walkExps[Math.floor(rng() * walkExps.length)],
      timer: 2.6 + rng() * 3.2,
      bubble: null,
    };
  }

  // Sit on current card/edge using real 13-sit frame
  if (r < 0.58) {
    const reaction = pickPageContextualReaction(bounds.pageContext, rng);
    return {
      ...prev,
      vx: 0,
      vy: 0,
      action: "sit",
      climbDir: 0,
      expression: reaction.expression,
      timer: 3.0 + rng() * 2.8,
      bubble: reaction.bubble,
    };
  }

  // Cheerful wave hello using real 11-wave-1 & 12-wave-2 frames!
  if (r < 0.69) {
    return {
      ...prev,
      vx: 0,
      vy: 0,
      action: "wave",
      climbDir: 0,
      expression: "01-happy",
      timer: 2.2 + rng() * 1.4,
      bubble:
        bounds.pageContext === "notes"
          ? "Hai! Lagi baca ya? 👋"
          : bounds.pageContext === "gallery"
            ? "Foto bareng yuk! 👋"
            : "Hai kamu! 👋",
    };
  }

  // Contextual emotional reaction showcasing the 20 custom expressions!
  if (r < 0.8) {
    const reaction = pickPageContextualReaction(bounds.pageContext, rng);
    return {
      ...prev,
      vx: 0,
      vy: 0,
      action: "express",
      climbDir: 0,
      expression: reaction.expression,
      timer: 2.8 + rng() * 2.4,
      bubble: reaction.bubble,
    };
  }

  // Big energetic jump (07-jump on ascent, 08-fall on descent!)
  if (r < 0.9) {
    const hopDir = rng() < 0.5 ? -1 : 1;
    return {
      ...prev,
      vx: hopDir * (65 + rng() * 55),
      vy: -(310 + rng() * 100),
      facing: hopDir > 0 ? "right" : "left",
      action: "hop",
      climbDir: 0,
      surfaceId: "air",
      expression: rng() < 0.5 ? "04-laugh" : "09-excited",
      timer: 2.2,
      bubble: rng() < 0.45 ? "Lompat! ✨" : null,
    };
  }

  // Cozy nap on top of card
  if (r < 0.95) {
    return {
      ...prev,
      vx: 0,
      vy: 0,
      action: "sleep",
      climbDir: 0,
      expression: "10-sleepy",
      timer: 3.8 + rng() * 3.0,
      bubble: "zZz...",
    };
  }

  // Natural blinking idle (01-idle + 02-blink)
  return {
    ...prev,
    vx: 0,
    vy: 0,
    facing: rng() < 0.5 ? "left" : "right",
    action: "idle",
    climbDir: 0,
    expression: "01-happy",
    timer: 2.2 + rng() * 2.0,
    bubble: null,
  };
}

export function stepShimejiPhysics(
  state: ShimejiState,
  dt: number,
  bounds: ViewportBounds,
  platforms: PlatformRect[] = [],
  rng = Math.random
): ShimejiState {
  const safeDt = Math.min(dt, 0.05);
  const floorY = Math.max(
    bounds.topMargin,
    bounds.height - bounds.spriteHeight - bounds.floorOffset
  );
  const maxX = Math.max(0, bounds.width - bounds.spriteWidth);

  const next: ShimejiState = {
    ...state,
    timer: state.timer - safeDt,
  };

  // --------------------------------------------------------------
  // 1. WALKING (on a UI card platform OR the viewport floor)
  // --------------------------------------------------------------
  if (next.action === "walk") {
    const prevX = next.x;
    next.x += next.vx * safeDt;

    // Check if walking into the side of a taller UI card -> climb it!
    const fy = getFootY(next.y, bounds.spriteHeight);
    for (const p of platforms) {
      if (p.id === next.surfaceId) continue;
      // Card spans vertically across our body
      if (fy > p.top + 16 && next.y < p.bottom - 10) {
        // Walking right into card's left wall
        if (
          next.vx > 0 &&
          prevX + bounds.spriteWidth * 0.72 <= p.left + 8 &&
          next.x + bounds.spriteWidth * 0.72 >= p.left
        ) {
          if (rng() < 0.72) {
            return {
              ...next,
              x: p.left - bounds.spriteWidth * 0.65,
              vx: 0,
              vy: 0,
              facing: "right",
              action: "climb_right",
              climbDir: -1,
              surfaceId: p.id,
              expression: "09-excited",
              timer: 3.0,
              bubble: "Panjat kotak ini!",
            };
          }
          next.vx = -Math.abs(next.vx);
          next.facing = "left";
        }
        // Walking left into card's right wall
        if (
          next.vx < 0 &&
          prevX + bounds.spriteWidth * 0.28 >= p.right - 8 &&
          next.x + bounds.spriteWidth * 0.28 <= p.right
        ) {
          if (rng() < 0.72) {
            return {
              ...next,
              x: p.right - bounds.spriteWidth * 0.35,
              vx: 0,
              vy: 0,
              facing: "left",
              action: "climb_left",
              climbDir: -1,
              surfaceId: p.id,
              expression: "09-excited",
              timer: 3.0,
              bubble: "Panjat ah~",
            };
          }
          next.vx = Math.abs(next.vx);
          next.facing = "right";
        }
      }
    }

    // Check if we walked off a UI card's edge (or if page scrolled under us!)
    if (next.surfaceId !== "floor") {
      const currentPlat = platforms.find((p) => p.id === next.surfaceId);
      const cx = getFootCenterX(next.x, bounds.spriteWidth);

      if (!currentPlat || currentPlat.top > bounds.height || currentPlat.top < 20) {
        // Platform scrolled away -> fall gracefully
        return {
          ...next,
          action: "fall",
          vy: 0,
          surfaceId: "air",
          expression: "08-surprised",
          bubble: null,
          timer: 2.0,
        };
      }

      // Snap smoothly to card top (handles smooth scrolling!)
      next.y = currentPlat.top - bounds.spriteHeight + 8;

      // Reached left or right ledge of the card
      if (cx < currentPlat.left + 12 || cx > currentPlat.right - 12) {
        const edgeChoice = rng();
        if (edgeChoice < 0.45) {
          // Hop off the card onto lower cards/floor!
          return {
            ...next,
            vx: next.vx * 0.9,
            vy: -140,
            action: "fall",
            surfaceId: "air",
            expression: "04-laugh",
            bubble: "Turun~ ✨",
            timer: 2.0,
          };
        } else if (edgeChoice < 0.7) {
          // Sit right at the edge dangling legs!
          return {
            ...next,
            x: Math.max(
              currentPlat.left - 8,
              Math.min(currentPlat.right - bounds.spriteWidth + 8, next.x)
            ),
            vx: 0,
            action: "sit",
            expression: "05-shy",
            bubble: "Duduk di pinggir~",
            timer: 3.2,
          };
        } else {
          // Turn around on the card
          next.vx = -next.vx;
          next.facing = next.vx > 0 ? "right" : "left";
          next.x = Math.max(
            currentPlat.left,
            Math.min(currentPlat.right - bounds.spriteWidth, next.x)
          );
        }
      }
    } else {
      next.y = floorY;
      // Viewport left/right walls -> climb!
      if (next.x <= 2) {
        next.x = 2;
        if (rng() < 0.65) {
          return {
            ...next,
            vx: 0,
            facing: "left",
            action: "climb_left",
            climbDir: -1,
            surfaceId: "wall_left",
            expression: "09-excited",
            timer: 2.8 + rng() * 2.2,
            bubble: "Panjat sisi kiri!",
          };
        }
        next.vx = Math.abs(next.vx);
        next.facing = "right";
      }
      if (next.x >= maxX - 2) {
        next.x = maxX - 2;
        if (rng() < 0.65) {
          return {
            ...next,
            vx: 0,
            facing: "right",
            action: "climb_right",
            climbDir: -1,
            surfaceId: "wall_right",
            expression: "09-excited",
            timer: 2.8 + rng() * 2.2,
            bubble: "Panjat sisi kanan!",
          };
        }
        next.vx = -Math.abs(next.vx);
        next.facing = "left";
      }
    }

    if (next.timer <= 0) {
      return pickNextSurfaceAction(next, bounds, platforms, rng);
    }
    return next;
  }

  // --------------------------------------------------------------
  // 2. CLIMBING (a UI card's vertical edge OR viewport left/right wall)
  // --------------------------------------------------------------
  if (next.action === "climb_left" || next.action === "climb_right") {
    const isLeftWall = next.action === "climb_left";
    const climbSpeed = 52;
    next.y += next.climbDir * climbSpeed * safeDt;

    // Climbing a specific UI card?
    if (next.surfaceId !== "wall_left" && next.surfaceId !== "wall_right") {
      const card = platforms.find((p) => p.id === next.surfaceId);
      if (!card) {
        return { ...next, action: "fall", vy: 0, surfaceId: "air" };
      }

      // Keep hugged against card edge
      next.x = isLeftWall
        ? card.right - bounds.spriteWidth * 0.35
        : card.left - bounds.spriteWidth * 0.65;

      // Reached top of the UI card -> vault onto the top of the card!
      const fy = getFootY(next.y, bounds.spriteHeight);
      if (fy <= card.top + 6) {
        return {
          ...next,
          x: isLeftWall ? card.right - bounds.spriteWidth + 4 : card.left + 4,
          y: card.top - bounds.spriteHeight + 8,
          vx: isLeftWall ? -54 : 54,
          vy: 0,
          facing: isLeftWall ? "left" : "right",
          action: "walk",
          climbDir: 0,
          surfaceId: card.id,
          expression: "01-happy",
          bubble: "Sampai atas! ✨",
          timer: 3.2,
        };
      }

      if (next.y >= floorY) {
        next.y = floorY;
        return pickNextSurfaceAction(
          { ...next, action: "idle", surfaceId: "floor", climbDir: 0 },
          bounds,
          platforms,
          rng
        );
      }
      return next;
    }

    // Climbing viewport left/right wall
    next.x = isLeftWall ? 2 : maxX - 2;

    if (next.y <= bounds.topMargin) {
      next.y = bounds.topMargin;
      if (rng() < 0.6) {
        return {
          ...next,
          vx: isLeftWall ? 95 : -95,
          vy: -120,
          facing: isLeftWall ? "right" : "left",
          action: "fall",
          climbDir: 0,
          surfaceId: "air",
          expression: "04-laugh",
          bubble: "Weee! ✨",
          timer: 2.0,
        };
      }
      next.climbDir = 1;
      next.timer = 2.5;
    }

    if (next.y >= floorY) {
      next.y = floorY;
      return pickNextSurfaceAction(
        { ...next, action: "idle", surfaceId: "floor", climbDir: 0, bubble: null },
        bounds,
        platforms,
        rng
      );
    }

    if (next.timer <= 0) {
      const choice = rng();
      if (choice < 0.45) {
        return {
          ...next,
          vx: isLeftWall ? 88 : -88,
          vy: -145,
          facing: isLeftWall ? "right" : "left",
          action: "fall",
          climbDir: 0,
          surfaceId: "air",
          expression: "08-surprised",
          bubble: "Lompat ke kartu~",
          timer: 2.0,
        };
      } else if (choice < 0.75) {
        next.climbDir = 1;
        next.timer = 2.4;
      } else {
        next.climbDir = 0;
        next.expression = "05-shy";
        next.bubble = "Intip dikit 👀";
        next.timer = 1.6;
      }
    }
    return next;
  }

  // --------------------------------------------------------------
  // 3. HOPPING / FALLING WITH GRAVITY (lands on ANY DOM platform!)
  // --------------------------------------------------------------
  if (next.action === "hop" || next.action === "fall") {
    const gravity = 720;
    const prevFootY = getFootY(next.y, bounds.spriteHeight);

    next.vy += gravity * safeDt;
    next.x = Math.max(2, Math.min(maxX - 2, next.x + next.vx * safeDt));
    next.y += next.vy * safeDt;

    // Never jump above the navbar ceiling!
    if (next.y < bounds.topMargin) {
      next.y = bounds.topMargin;
      if (next.vy < 0) next.vy = 20;
    }

    const nextFootY = getFootY(next.y, bounds.spriteHeight);
    const cx = getFootCenterX(next.x, bounds.spriteWidth);

    // Only land on platforms while moving downward (vy > 0)
    if (next.vy > 0) {
      let landed: PlatformRect | null = null;
      for (const p of platforms) {
        if (
          cx >= p.left + 10 &&
          cx <= p.right - 10 &&
          prevFootY <= p.top + 14 &&
          nextFootY >= p.top
        ) {
          if (!landed || p.top < landed.top) {
            landed = p;
          }
        }
      }

      if (landed) {
        return pickNextSurfaceAction(
          {
            ...next,
            y: landed.top - bounds.spriteHeight + 8,
            vx: 0,
            vy: 0,
            action: "idle",
            surfaceId: landed.id,
            bubble: null,
          },
          bounds,
          platforms,
          rng
        );
      }
    }

    // Fallback: land on viewport floor
    if (next.y >= floorY) {
      return pickNextSurfaceAction(
        {
          ...next,
          y: floorY,
          vx: 0,
          vy: 0,
          action: "idle",
          surfaceId: "floor",
          bubble: null,
        },
        bounds,
        platforms,
        rng
      );
    }

    return next;
  }

  // --------------------------------------------------------------
  // 4. IDLE / SIT / SLEEP (stay anchored to current UI card or floor)
  // --------------------------------------------------------------
  if (next.surfaceId !== "floor") {
    const plat = platforms.find((p) => p.id === next.surfaceId);
    if (!plat || plat.top > bounds.height || plat.top < 20) {
      return { ...next, action: "fall", vy: 0, surfaceId: "air" };
    }
    next.y = plat.top - bounds.spriteHeight + 8;
  } else {
    next.y = floorY;
  }

  if (next.timer <= 0) {
    return pickNextSurfaceAction(next, bounds, platforms, rng);
  }
  return next;
}
