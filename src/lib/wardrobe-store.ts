import type { RowDataPacket } from "mysql2/promise";
import { getMysqlPool } from "@/lib/mysql";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  getDefaultOutfitForRole,
  getWardrobeCatalog,
  isItemUnlocked,
  OPTIONAL_SLOTS,
  type EquippedOutfit,
  type WardrobeSlot,
} from "@/lib/wardrobe";
import type { PartnerKey } from "@/types";

export type AvatarMode = "original" | "wardrobe";

export interface PartnerWardrobeState {
  ownerId: string;
  avatarMode: AvatarMode;
  equipped: EquippedOutfit;
  ownedItems: string[];
  coins: number;
  lastDailyClaim: string | null;
  updatedAt: string;
}

const STARTING_COINS = 150;
export const DAILY_CLAIM_COINS = 30;

const globalForWardrobe = globalThis as unknown as {
  __hntWardrobeMapV2?: Map<string, PartnerWardrobeState>;
};

function getLocalWardrobeMap(): Map<string, PartnerWardrobeState> {
  if (!globalForWardrobe.__hntWardrobeMapV2) {
    const map = new Map<string, PartnerWardrobeState>();
    const now = new Date().toISOString();
    map.set("partner_a", {
      ownerId: "partner_a",
      avatarMode: "original",
      equipped: getDefaultOutfitForRole("him"),
      ownedItems: [],
      coins: STARTING_COINS,
      lastDailyClaim: null,
      updatedAt: now,
    });
    map.set("partner_b", {
      ownerId: "partner_b",
      avatarMode: "original",
      equipped: getDefaultOutfitForRole("her"),
      ownedItems: [],
      coins: STARTING_COINS,
      lastDailyClaim: null,
      updatedAt: now,
    });
    globalForWardrobe.__hntWardrobeMapV2 = map;
  }
  return globalForWardrobe.__hntWardrobeMapV2;
}

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function normalizeEquipped(
  raw: unknown,
  role: "him" | "her"
): EquippedOutfit {
  const fallback = getDefaultOutfitForRole(role);
  if (!raw || typeof raw !== "object") return fallback;
  const obj = raw as Partial<EquippedOutfit>;
  return {
    base: typeof obj.base === "string" ? obj.base : fallback.base,
    expression:
      typeof obj.expression === "string" ? obj.expression : fallback.expression,
    bottom: typeof obj.bottom === "string" ? obj.bottom : fallback.bottom,
    shoes: typeof obj.shoes === "string" ? obj.shoes : fallback.shoes,
    top: typeof obj.top === "string" ? obj.top : fallback.top,
    hair: typeof obj.hair === "string" ? obj.hair : fallback.hair,
    glasses: typeof obj.glasses === "string" ? obj.glasses : null,
    head_acc: typeof obj.head_acc === "string" ? obj.head_acc : null,
    back_acc: typeof obj.back_acc === "string" ? obj.back_acc : null,
  };
}

export async function getPartnerWardrobe(
  ownerId: string,
  role: "him" | "her",
  defaultMode: AvatarMode = ownerId === "partner_a" || ownerId === "partner_b"
    ? "original"
    : "wardrobe"
): Promise<PartnerWardrobeState> {
  // 1. Laragon MySQL persistence (primary when MYSQL_HOST & MYSQL_DATABASE are set)
  const pool = getMysqlPool();
  if (pool) {
    try {
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT owner_id, avatar_mode, equipped_json, owned_items_json, coins, DATE_FORMAT(last_daily_claim, '%Y-%m-%d') AS last_daily_claim, updated_at FROM partner_wardrobes WHERE owner_id = ? LIMIT 1",
        [ownerId]
      );
      if (rows.length > 0) {
        const r = rows[0];
        const parsedEquipped =
          typeof r.equipped_json === "string"
            ? JSON.parse(r.equipped_json)
            : r.equipped_json;
        const parsedOwned =
          typeof r.owned_items_json === "string"
            ? JSON.parse(r.owned_items_json)
            : r.owned_items_json;
        return {
          ownerId,
          avatarMode: r.avatar_mode === "wardrobe" ? "wardrobe" : "original",
          equipped: normalizeEquipped(parsedEquipped, role),
          ownedItems: Array.isArray(parsedOwned) ? parsedOwned : [],
          coins: typeof r.coins === "number" ? r.coins : STARTING_COINS,
          lastDailyClaim: r.last_daily_claim || null,
          updatedAt: r.updated_at
            ? new Date(r.updated_at).toISOString()
            : new Date().toISOString(),
        };
      }

      const created: PartnerWardrobeState = {
        ownerId,
        avatarMode: defaultMode,
        equipped: getDefaultOutfitForRole(role),
        ownedItems: [],
        coins: STARTING_COINS,
        lastDailyClaim: null,
        updatedAt: new Date().toISOString(),
      };
      await pool.query(
        "INSERT IGNORE INTO partner_wardrobes (owner_id, avatar_mode, equipped_json, owned_items_json, coins, last_daily_claim) VALUES (?, ?, ?, ?, ?, ?)",
        [
          created.ownerId,
          created.avatarMode,
          JSON.stringify(created.equipped),
          JSON.stringify(created.ownedItems),
          created.coins,
          null,
        ]
      );
      return created;
    } catch {
      // Graceful fallback to local memory if MySQL isn't reachable yet
    }
  }

  const admin = getSupabaseAdmin();
  const isDbPartnerKey = ownerId === "partner_a" || ownerId === "partner_b";

  if (!admin || !isDbPartnerKey) {
    const map = getLocalWardrobeMap();
    const existing = map.get(ownerId);
    if (existing) return existing;
    const created: PartnerWardrobeState = {
      ownerId,
      avatarMode: defaultMode,
      equipped: getDefaultOutfitForRole(role),
      ownedItems: [],
      coins: STARTING_COINS,
      lastDailyClaim: null,
      updatedAt: new Date().toISOString(),
    };
    map.set(ownerId, created);
    return created;
  }

  const { data, error } = await admin
    .from("partner_wardrobes")
    .select("*")
    .eq("partner_key", ownerId)
    .maybeSingle();

  if (error || !data) {
    const fallback: PartnerWardrobeState = {
      ownerId,
      avatarMode: defaultMode,
      equipped: getDefaultOutfitForRole(role),
      ownedItems: [],
      coins: STARTING_COINS,
      lastDailyClaim: null,
      updatedAt: new Date().toISOString(),
    };
    if (!error) {
      await admin.from("partner_wardrobes").upsert({
        partner_key: ownerId,
        avatar_mode: fallback.avatarMode,
        equipped: fallback.equipped,
        owned_items: fallback.ownedItems,
        coins: fallback.coins,
        last_daily_claim: null,
      });
    }
    return fallback;
  }

  return {
    ownerId,
    avatarMode: data.avatar_mode === "wardrobe" ? "wardrobe" : "original",
    equipped: normalizeEquipped(data.equipped, role),
    ownedItems: Array.isArray(data.owned_items) ? data.owned_items : [],
    coins: typeof data.coins === "number" ? data.coins : STARTING_COINS,
    lastDailyClaim: data.last_daily_claim || null,
    updatedAt: data.updated_at || new Date().toISOString(),
  };
}

async function savePartnerWardrobe(state: PartnerWardrobeState): Promise<void> {
  state.updatedAt = new Date().toISOString();

  const pool = getMysqlPool();
  if (pool) {
    try {
      await pool.query(
        `INSERT INTO partner_wardrobes (owner_id, avatar_mode, equipped_json, owned_items_json, coins, last_daily_claim)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           avatar_mode = VALUES(avatar_mode),
           equipped_json = VALUES(equipped_json),
           owned_items_json = VALUES(owned_items_json),
           coins = VALUES(coins),
           last_daily_claim = VALUES(last_daily_claim)`,
        [
          state.ownerId,
          state.avatarMode,
          JSON.stringify(state.equipped),
          JSON.stringify(state.ownedItems),
          state.coins,
          state.lastDailyClaim,
        ]
      );
      return;
    } catch {
      // Fallback below
    }
  }

  const admin = getSupabaseAdmin();
  const isDbPartnerKey =
    state.ownerId === "partner_a" || state.ownerId === "partner_b";
  if (!admin || !isDbPartnerKey) {
    getLocalWardrobeMap().set(state.ownerId, state);
    return;
  }

  await admin.from("partner_wardrobes").upsert({
    partner_key: state.ownerId,
    avatar_mode: state.avatarMode,
    equipped: state.equipped,
    owned_items: state.ownedItems,
    coins: state.coins,
    last_daily_claim: state.lastDailyClaim,
    updated_at: state.updatedAt,
  });
}

export async function setPartnerAvatarMode(
  ownerId: string,
  role: "him" | "her",
  mode: AvatarMode
): Promise<PartnerWardrobeState> {
  const state = await getPartnerWardrobe(ownerId, role);
  state.avatarMode = mode;
  await savePartnerWardrobe(state);
  return state;
}

export async function equipWardrobeItem(input: {
  ownerId: string;
  role: "him" | "her";
  slot: WardrobeSlot;
  itemId: string | null;
  daysTogether: number;
}): Promise<{ ok: true; state: PartnerWardrobeState } | { ok: false; error: string }> {
  const state = await getPartnerWardrobe(input.ownerId, input.role);

  if (input.itemId === null) {
    if (!OPTIONAL_SLOTS.includes(input.slot)) {
      return { ok: false, error: "Slot ini tidak dapat dikosongkan." };
    }
    state.equipped = { ...state.equipped, [input.slot]: null };
    await savePartnerWardrobe(state);
    return { ok: true, state };
  }

  const catalog = getWardrobeCatalog();
  const item = catalog.items.find((i) => i.id === input.itemId);
  if (!item || item.slot !== input.slot) {
    return { ok: false, error: "Item wardrobe tidak ditemukan." };
  }

  if (item.gender !== "unisex" && item.gender !== input.role) {
    return {
      ok: false,
      error: "Item ini tidak sesuai dengan gender akunmu.",
    };
  }

  if (!isItemUnlocked(item, state.ownedItems, input.daysTogether)) {
    if (item.unlockType === "milestone") {
      return {
        ok: false,
        error: `Item ini terbuka otomatis saat hubungan mencapai ${item.milestoneDays} hari.`,
      };
    }
    return {
      ok: false,
      error: `Beli item ini dulu dengan ${item.priceCoins ?? 0} koin ya.`,
    };
  }

  state.avatarMode = "wardrobe";
  state.equipped = { ...state.equipped, [input.slot]: item.id };
  await savePartnerWardrobe(state);
  return { ok: true, state };
}

export async function purchaseWardrobeItem(input: {
  ownerId: string;
  role: "him" | "her";
  itemId: string;
}): Promise<{ ok: true; state: PartnerWardrobeState } | { ok: false; error: string }> {
  const catalog = getWardrobeCatalog();
  const item = catalog.items.find((i) => i.id === input.itemId);
  if (!item) {
    return { ok: false, error: "Item tidak ditemukan di katalog." };
  }
  if (item.gender !== "unisex" && item.gender !== input.role) {
    return {
      ok: false,
      error: "Item ini tidak sesuai dengan gender akunmu.",
    };
  }
  if (item.unlockType !== "coins") {
    return { ok: false, error: "Item ini tidak dibeli dengan koin." };
  }

  const state = await getPartnerWardrobe(input.ownerId, input.role);
  if (state.ownedItems.includes(item.id)) {
    return { ok: true, state };
  }

  const price = item.priceCoins ?? 0;
  if (state.coins < price) {
    return {
      ok: false,
      error: `Koin belum cukup (butuh ${price} koin, saldomu ${state.coins} koin).`,
    };
  }

  state.coins -= price;
  state.ownedItems = [...state.ownedItems, item.id];
  state.avatarMode = "wardrobe";
  state.equipped = { ...state.equipped, [item.slot]: item.id };
  await savePartnerWardrobe(state);
  return { ok: true, state };
}

export async function claimDailyWardrobeCoins(
  ownerId: string,
  role: "him" | "her"
): Promise<{ ok: true; awarded: number; state: PartnerWardrobeState } | { ok: false; error: string }> {
  const state = await getPartnerWardrobe(ownerId, role);
  const today = getTodayDateString();
  if (state.lastDailyClaim === today) {
    return { ok: false, error: "Koin harian hari ini sudah diklaim. Balik lagi besok ya!" };
  }

  state.coins += DAILY_CLAIM_COINS;
  state.lastDailyClaim = today;
  await savePartnerWardrobe(state);
  return { ok: true, awarded: DAILY_CLAIM_COINS, state };
}

export async function awardActivityCoins(
  ownerId: string,
  role: "him" | "her",
  amount: number
): Promise<number> {
  if (amount <= 0) return 0;
  try {
    const state = await getPartnerWardrobe(ownerId, role);
    state.coins += amount;
    await savePartnerWardrobe(state);
    return state.coins;
  } catch {
    return 0;
  }
}

export async function resetPartnerOutfitToDefault(
  ownerId: string,
  role: "him" | "her"
): Promise<PartnerWardrobeState> {
  const state = await getPartnerWardrobe(ownerId, role);
  state.equipped = getDefaultOutfitForRole(role);
  await savePartnerWardrobe(state);
  return state;
}
