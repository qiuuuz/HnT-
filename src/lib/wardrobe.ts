import rawCatalog from "../../public/mascot/wardrobe/catalog.json";
import type { MascotExpression } from "@/types";

export type WardrobeSlot =
  | "base"
  | "expression"
  | "bottom"
  | "shoes"
  | "top"
  | "hair"
  | "glasses"
  | "head_acc"
  | "back_acc";

export type RenderSlot = WardrobeSlot | "hair_back";

export type WardrobePoseFrame =
  | "idle"
  | "walk-1"
  | "walk-2"
  | "walk-3"
  | "jump"
  | "climb-1"
  | "climb-2"
  | "kangen-1"
  | "kangen-2"
  | "sayang-1"
  | "sayang-2"
  | "peluk-open"
  | "peluk-hug"
  | "semangat-1"
  | "semangat-2"
  | "hehe-1"
  | "hehe-2"
  | "istirahat-1"
  | "istirahat-2";

export type WardrobeClipKey =
  | "idle"
  | "walk"
  | "jump"
  | "climb"
  | "kangen"
  | "sayang"
  | "peluk"
  | "semangat"
  | "hehe"
  | "istirahat";

export interface LayerOrderEntry {
  slot: RenderSlot;
  zIndex: number;
  label: string;
}

export interface WardrobeItem {
  id: string;
  name: string;
  slot: WardrobeSlot;
  gender: "him" | "her" | "unisex";
  src: string;
  backSrc?: string;
  unlockType: "free" | "coins" | "milestone";
  priceCoins?: number;
  milestoneDays?: number;
  badge?: string;
}

export interface EquippedOutfit {
  base: string;
  expression: string;
  bottom: string;
  shoes: string;
  top: string;
  hair: string;
  glasses: string | null;
  head_acc: string | null;
  back_acc: string | null;
}

export interface WardrobeAnimationsSpec {
  animatedSlots: WardrobeSlot[];
  headBobSlots: RenderSlot[];
  posePathTemplate: string;
  slotFolders: Partial<Record<WardrobeSlot, string>>;
  poses: Partial<Record<WardrobePoseFrame, { headBobLogicalPx: number }>>;
  clips: Partial<Record<WardrobeClipKey, { frames: WardrobePoseFrame[]; fps: number }>>;
}

export interface WardrobeCatalog {
  version: string;
  canvas: {
    logicalWidth: number;
    logicalHeight: number;
    pixelScale: number;
    outputWidth: number;
    outputHeight: number;
    renderingHint: string;
  };
  animations?: WardrobeAnimationsSpec;
  layerOrder: LayerOrderEntry[];
  defaultPresets: {
    him: EquippedOutfit;
    her: EquippedOutfit;
  };
  items: WardrobeItem[];
}

export interface ResolvedAvatarLayer {
  key: string;
  slot: RenderSlot;
  src: string;
  fallbackSrc: string;
  zIndex: number;
  headBobPercent: number;
  alt: string;
}

export const OPTIONAL_SLOTS: WardrobeSlot[] = ["glasses", "head_acc", "back_acc"];

const CACHE_VER = (rawCatalog as WardrobeCatalog).version || "7.0.0";

function withVersion(url: string): string {
  return url.includes("?") ? url : `${url}?v=${CACHE_VER}`;
}

export function getWardrobeCatalog(): WardrobeCatalog {
  return rawCatalog as WardrobeCatalog;
}

export function getDefaultOutfitForRole(role: "him" | "her"): EquippedOutfit {
  const catalog = getWardrobeCatalog();
  return { ...catalog.defaultPresets[role] };
}

export function isItemUnlocked(
  item: WardrobeItem,
  ownedIds: readonly string[],
  daysTogether: number
): boolean {
  if (item.unlockType === "free") return true;
  if (item.unlockType === "milestone") {
    return daysTogether >= (item.milestoneDays ?? 0);
  }
  return ownedIds.includes(item.id);
}

/**
 * Maps full 20-expression MascotExpression keys (e.g. "02-love") to the matching
 * modular wardrobe expression item ID (e.g. "love").
 */
export function mapExpressionToWardrobeId(
  expression: MascotExpression,
  role: "him" | "her" = "him"
): string {
  switch (expression) {
    case "01-happy":
    case "17-proud":
    case "20-bliss":
      return role === "her" ? "happy-lash" : "happy";
    case "02-love":
      return "love";
    case "03-kangen":
    case "06-sad":
    case "19-crying":
      return "kangen";
    case "04-laugh":
    case "16-silly":
      return "laugh";
    case "05-shy":
    case "18-nervous":
      return "shy";
    case "07-angry":
      return "angry";
    case "08-surprised":
    case "09-excited":
    case "15-hungry":
      return "excited";
    case "10-sleepy":
      return "sleepy";
    case "11-wink":
    case "13-cool":
    case "14-confused":
      return "wink";
    case "12-kiss":
      return "kiss";
    default:
      return role === "her" ? "happy-lash" : "happy";
  }
}

/**
 * Resolves all visible PNG layers in exact zIndex order from catalog.json (v3.0.0):
 * - Uses pose-specific PNGs for `animatedSlots` (base, bottom, shoes, top) when poseFrame !== "idle"
 * - Applies exact `headBobLogicalPx` vertical offset to `headBobSlots`
 * - Auto-renders `hair_back` at zIndex: 8 if the equipped `hair` item has `backSrc`
 */
export function resolveAvatarLayers(
  equipped: EquippedOutfit,
  catalog: WardrobeCatalog = getWardrobeCatalog(),
  overrideExpressionId?: string,
  poseFrame: WardrobePoseFrame = "idle"
): ResolvedAvatarLayer[] {
  const itemById = new Map<string, WardrobeItem>();
  for (const item of catalog.items) {
    itemById.set(item.id, item);
  }

  const effectiveEquipped: EquippedOutfit = overrideExpressionId
    ? { ...equipped, expression: overrideExpressionId }
    : equipped;

  const anim = catalog.animations;
  const animatedSet = new Set<WardrobeSlot>(anim?.animatedSlots ?? []);
  const headBobSet = new Set<RenderSlot>(anim?.headBobSlots ?? []);
  const headBobPx = anim?.poses?.[poseFrame]?.headBobLogicalPx ?? 0;
  const headBobPercent = (headBobPx / (catalog.canvas.logicalHeight || 40)) * 100;

  const layers: ResolvedAvatarLayer[] = [];

  for (const entry of catalog.layerOrder) {
    if (entry.slot === "hair_back") {
      const hairId = effectiveEquipped.hair;
      const hairItem = hairId ? itemById.get(hairId) : undefined;
      if (hairItem?.backSrc) {
        const versionedBack = withVersion(hairItem.backSrc);
        layers.push({
          key: `hair_back:${hairItem.id}`,
          slot: "hair_back",
          src: versionedBack,
          fallbackSrc: versionedBack,
          zIndex: entry.zIndex,
          headBobPercent: headBobSet.has("hair_back") ? headBobPercent : 0,
          alt: `${hairItem.name} (belakang)`,
        });
      }
      continue;
    }

    const equippedId = effectiveEquipped[entry.slot];
    if (!equippedId) continue;
    const item = itemById.get(equippedId);
    if (!item) continue;

    let src = item.src;
    if (poseFrame !== "idle" && anim && animatedSet.has(entry.slot)) {
      const folder = anim.slotFolders[entry.slot];
      if (folder) {
        src = anim.posePathTemplate
          .replace("{folder}", folder)
          .replace("{pose}", poseFrame)
          .replace("{id}", item.id);
      }
    }

    layers.push({
      key: `${entry.slot}:${item.id}`,
      slot: entry.slot,
      src: withVersion(src),
      fallbackSrc: withVersion(item.src),
      zIndex: entry.zIndex,
      headBobPercent: headBobSet.has(entry.slot) ? headBobPercent : 0,
      alt: item.name,
    });
  }

  return layers.sort((a, b) => a.zIndex - b.zIndex);
}

/**
 * Returns all pose-frame image URLs for the currently equipped outfit so they can
 * be preloaded into browser memory for zero-flicker 8fps animation.
 */
export function getOutfitPreloadUrls(
  equipped: EquippedOutfit,
  catalog: WardrobeCatalog = getWardrobeCatalog()
): string[] {
  const frames: WardrobePoseFrame[] = [
    "idle",
    "walk-1",
    "walk-2",
    "walk-3",
    "jump",
    "climb-1",
    "climb-2",
  ];
  const urls = new Set<string>();
  for (const frame of frames) {
    for (const layer of resolveAvatarLayers(equipped, catalog, undefined, frame)) {
      urls.add(layer.src);
    }
  }
  return Array.from(urls);
}
