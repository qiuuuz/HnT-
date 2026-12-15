import { describe, expect, it } from "vitest";
import { computeLilyAsciiGrid, getLilyGrowthStage } from "@/lib/lily3d-ascii";

describe("3D Oriental Lily ASCII Engine", () => {
  it("maps scroll progress 0..1 across the 95-day Bulb-to-Blooms timeline", () => {
    expect(getLilyGrowthStage(0).phase).toBe("bulb");
    expect(getLilyGrowthStage(0).day).toBe(1);

    expect(getLilyGrowthStage(0.35).phase).toBe("leaves");
    expect(getLilyGrowthStage(0.65).phase).toBe("bud");

    expect(getLilyGrowthStage(1).phase).toBe("bloom");
    expect(getLilyGrowthStage(1).day).toBe(95);
  });

  it("renders progressively richer 3D ASCII cells from bulb to full bloom", () => {
    const bulbGrid = computeLilyAsciiGrid({
      cols: 64,
      rows: 40,
      progress: 0.05,
      timeSec: 0,
    });
    const bloomGrid = computeLilyAsciiGrid({
      cols: 64,
      rows: 40,
      progress: 0.98,
      timeSec: 1.2,
    });

    const bulbCount = bulbGrid.filter(Boolean).length;
    const bloomCount = bloomGrid.filter(Boolean).length;

    expect(bulbCount).toBeGreaterThan(20);
    expect(bloomCount).toBeGreaterThan(bulbCount);
  });
});
