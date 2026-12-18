import { describe, expect, it } from "vitest";
import {
  getDefaultOutfitForRole,
  getWardrobeCatalog,
  isItemUnlocked,
  resolveAvatarLayers,
} from "@/lib/wardrobe";

describe("Modular Avatar Wardrobe & Milestone Shop", () => {
  it("stacks layers in catalog layerOrder and auto-renders hair_back at zIndex 8 when hair has backSrc", () => {
    const catalog = getWardrobeCatalog();
    const outfit = {
      ...getDefaultOutfitForRole("her"),
      hair: "hair-long-layered-dark",
      head_acc: "halo-gold",
      back_acc: "wings-angel-white",
    };

    const layers = resolveAvatarLayers(outfit, catalog);
    const hairBack = layers.find((l) => l.slot === "hair_back");
    expect(hairBack).toBeDefined();
    expect(hairBack?.zIndex).toBe(8);
    expect(hairBack?.src).toContain("/mascot/wardrobe/hair/hair-long-layered-dark-back.png");

    // Verify strictly non-decreasing zIndex order
    for (let i = 1; i < layers.length; i++) {
      expect(layers[i].zIndex).toBeGreaterThanOrEqual(layers[i - 1].zIndex);
    }
  });

  it("resolves v3.0.0 pose PNGs for animatedSlots and headBobPercent for headBobSlots", () => {
    const catalog = getWardrobeCatalog();
    const outfit = {
      ...getDefaultOutfitForRole("him"),
      head_acc: "halo-gold",
    };

    const walkLayers = resolveAvatarLayers(outfit, catalog, undefined, "walk-1");
    const topWalk = walkLayers.find((l) => l.slot === "top");
    const haloWalk = walkLayers.find((l) => l.slot === "head_acc");
    expect(topWalk?.src).toContain("/mascot/wardrobe/tops/poses/walk-1/cream-jacket-black-tee.png");
    expect(topWalk?.headBobPercent).toBe(0);
    // -1px on 40px logicalHeight = -2.5%
    expect(haloWalk?.headBobPercent).toBeCloseTo(-2.5, 4);

    const jumpLayers = resolveAvatarLayers(outfit, catalog, undefined, "jump");
    const shoesJump = jumpLayers.find((l) => l.slot === "shoes");
    const haloJump = jumpLayers.find((l) => l.slot === "head_acc");
    expect(shoesJump?.src).toContain("/mascot/wardrobe/shoes/poses/jump/sneakers-panda.png");
    // -1px on 40px logicalHeight = -2.5% (v7.0.0)
    expect(haloJump?.headBobPercent).toBeCloseTo(-2.5, 4);
  });

  it("enforces free, coins, and milestone unlock rules (e.g. Ring Halo Emas at >= 365 days)", () => {
    const catalog = getWardrobeCatalog();
    const freeItem = catalog.items.find((i) => i.id === "skin-warm")!;
    const coinItem = catalog.items.find((i) => i.id === "cap-navy")!;
    const haloGold = catalog.items.find((i) => i.id === "halo-gold")!;

    expect(isItemUnlocked(freeItem, [], 0)).toBe(true);
    expect(isItemUnlocked(coinItem, [], 1000)).toBe(false);
    expect(isItemUnlocked(coinItem, ["cap-navy"], 0)).toBe(true);

    // Ring Halo Emas unlocks automatically at >= 365 days (1 year)
    expect(isItemUnlocked(haloGold, [], 364)).toBe(false);
    expect(isItemUnlocked(haloGold, [], 365)).toBe(true);
  });
});
