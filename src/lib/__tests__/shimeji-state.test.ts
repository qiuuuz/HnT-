import { describe, expect, it } from "vitest";
import {
  createInitialShimejiState,
  getPoseForAction,
  stepShimejiPhysics,
  type PlatformRect,
  type ShimejiState,
  type ViewportBounds,
} from "@/lib/shimeji-state";

const BOUNDS: ViewportBounds = {
  width: 1200,
  height: 800,
  spriteWidth: 100,
  spriteHeight: 100,
  floorOffset: 4,
  topMargin: 64,
};

const CARD_PLATFORM: PlatformRect = {
  id: "hero-card",
  left: 200,
  right: 700,
  top: 400,
  bottom: 620,
};

describe("Autonomous Shimeji DOM-Platform Physics", () => {
  it("lands cleanly on top of a UI card platform when falling from above", () => {
    let state: ShimejiState = {
      ...createInitialShimejiState(BOUNDS),
      x: 350,
      y: 260, // above CARD_PLATFORM (top = 400)
      vx: 0,
      vy: 40,
      action: "fall",
      surfaceId: "air",
      timer: 2,
    };

    for (let i = 0; i < 35; i++) {
      state = stepShimejiPhysics(
        state,
        0.02,
        BOUNDS,
        [CARD_PLATFORM],
        () => 0.3
      );
    }

    // Should have landed on CARD_PLATFORM top (400 - 100 + 8 = 308), not fallen to floor
    expect(state.surfaceId).toBe("hero-card");
    expect(state.y).toBe(CARD_PLATFORM.top - BOUNDS.spriteHeight + 8);
  });

  it("latches onto and climbs a UI card side wall when walking into it", () => {
    const state: ShimejiState = {
      ...createInitialShimejiState(BOUNDS),
      x: CARD_PLATFORM.left - BOUNDS.spriteWidth * 0.72 - 1,
      y: 520 - BOUNDS.spriteHeight + 8, // vertically beside CARD_PLATFORM (400..620)
      vx: 120,
      vy: 0,
      action: "walk",
      surfaceId: "floor",
      timer: 5,
    };

    const next = stepShimejiPhysics(
      state,
      0.05,
      BOUNDS,
      [CARD_PLATFORM],
      () => 0.2
    );

    expect(next.action).toBe("climb_right");
    expect(next.surfaceId).toBe("hero-card");
    expect(getPoseForAction(next.action)).toBe("climb");
  });
});
