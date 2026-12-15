import crypto from "crypto";
import { hashUserPin, verifyUserPinHash } from "@/lib/auth";

export type UserGender = "male" | "female";

export interface LocalAccountRecord {
  email: string;
  name: string;
  gender: UserGender;
  passwordHash: string;
  pinHash: string | null;
  provider: "email" | "google";
  pairId: string | null;
  partnerEmail: string | null;
  pendingPairHash: string | null;
  mascotChoice: "self" | "commission" | null;
  mascotStatus: "none" | "waiting_payment" | "waiting_dev" | "ready";
  selfMascotUrl: string | null;
  createdAt: string;
}

export interface QrisOrderRecord {
  id: string;
  pairId: string;
  email: string;
  createdByName: string;
  paidByName: string | null;
  amount: number;
  breakdown: {
    serviceFee: number;
    qrisAdminFee: number;
    total: number;
    packageLabel: string;
  };
  status: "PENDING" | "PAID" | "EXPIRED";
  qrString: string;
  referencePhotoUrl: string | null;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
  mode: "live" | "sandbox";
}

const globalForAccountStore = globalThis as unknown as {
  __hntAccountsV3?: Map<string, LocalAccountRecord>;
  __hntQrisOrdersV3?: Map<string, QrisOrderRecord>;
  __hntPairStartDates?: Map<string, string>;
};

export function getPairStartDatesStore(): Map<string, string> {
  if (!globalForAccountStore.__hntPairStartDates) {
    const map = new Map<string, string>();
    map.set(
      "pair-hnt-default",
      process.env.RELATIONSHIP_START_DATE?.trim() || "2024-05-12T00:00:00+07:00"
    );
    globalForAccountStore.__hntPairStartDates = map;
  }
  return globalForAccountStore.__hntPairStartDates;
}

export function getStartDateForPair(pairId: string | null): string {
  const fallback =
    process.env.RELATIONSHIP_START_DATE?.trim() || "2024-05-12T00:00:00+07:00";
  if (!pairId) return fallback;
  return getPairStartDatesStore().get(pairId) || fallback;
}

export function setStartDateForPair(
  pairId: string,
  isoDateOnly: string
): { ok: true; startDate: string } | { ok: false; error: string } {
  const cleaned = isoDateOnly.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    return { ok: false, error: "Format tanggal tidak valid (YYYY-MM-DD)." };
  }
  const iso = `${cleaned}T00:00:00+07:00`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime()) || parsed.getTime() > Date.now()) {
    return {
      ok: false,
      error: "Tanggal jadian tidak boleh melebihi hari ini.",
    };
  }
  getPairStartDatesStore().set(pairId, iso);
  return { ok: true, startDate: iso };
}

export function getAccountsStore(): Map<string, LocalAccountRecord> {
  if (!globalForAccountStore.__hntAccountsV3) {
    const map = new Map<string, LocalAccountRecord>();
    const now = new Date().toISOString();
    map.set("fikryalhaqqi@gmail.com", {
      email: "fikryalhaqqi@gmail.com",
      name: "Fikry",
      gender: "male",
      passwordHash: hashUserPin("hnt12345"),
      pinHash: hashUserPin("1234"),
      provider: "google",
      pairId: "pair-hnt-default",
      partnerEmail: "taniaandarissyakilah@gmail.com",
      pendingPairHash: null,
      mascotChoice: "self",
      mascotStatus: "ready",
      selfMascotUrl: "/mascot/him/01-happy.png?v=2",
      createdAt: now,
    });
    map.set("taniaandarissyakilah@gmail.com", {
      email: "taniaandarissyakilah@gmail.com",
      name: "Tania",
      gender: "female",
      passwordHash: hashUserPin("hnt56789"),
      pinHash: hashUserPin("5678"),
      provider: "google",
      pairId: "pair-hnt-default",
      partnerEmail: "fikryalhaqqi@gmail.com",
      pendingPairHash: null,
      mascotChoice: "self",
      mascotStatus: "ready",
      selfMascotUrl: "/mascot/her/01-happy.png?v=2",
      createdAt: now,
    });
    globalForAccountStore.__hntAccountsV3 = map;
  }
  return globalForAccountStore.__hntAccountsV3;
}

export function getQrisOrdersStore(): Map<string, QrisOrderRecord> {
  if (!globalForAccountStore.__hntQrisOrdersV3) {
    globalForAccountStore.__hntQrisOrdersV3 = new Map();
  }
  return globalForAccountStore.__hntQrisOrdersV3;
}

export function getOrCreateAccount(
  email: string,
  defaults?: { name?: string; gender?: UserGender; provider?: "email" | "google" }
): LocalAccountRecord {
  const normalized = email.trim().toLowerCase();
  const store = getAccountsStore();
  let acc = store.get(normalized);
  if (!acc) {
    acc = {
      email: normalized,
      name: defaults?.name?.trim() || normalized.split("@")[0],
      gender: defaults?.gender === "female" ? "female" : "male",
      passwordHash: "",
      pinHash: null,
      provider: defaults?.provider || "google",
      pairId: null,
      partnerEmail: null,
      pendingPairHash: null,
      mascotChoice: null,
      mascotStatus: "none",
      selfMascotUrl: null,
      createdAt: new Date().toISOString(),
    };
    store.set(normalized, acc);
  }
  return acc;
}

export function createUserPairHash(
  email: string
): { ok: true; pairHash: string } | { ok: false; error: string } {
  const acc = getOrCreateAccount(email);
  if (acc.pairId && acc.partnerEmail) {
    return {
      ok: false,
      error: "Akunmu sudah terhubung dengan pasangan (maksimal 1 pasangan per akun).",
    };
  }
  if (acc.pendingPairHash) {
    return { ok: true, pairHash: acc.pendingPairHash };
  }
  const raw = crypto.randomBytes(6).toString("hex").toUpperCase();
  const hash = `HNT-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
  acc.pendingPairHash = hash;
  return { ok: true, pairHash: hash };
}

export function redeemUserPairHash(
  email: string,
  rawHash: string
): { ok: true; pairId: string; partnerName: string } | { ok: false; error: string } {
  const normalizedHash = rawHash.trim().toUpperCase();
  const me = getOrCreateAccount(email);

  if (me.pairId && me.partnerEmail) {
    return {
      ok: false,
      error: "Akunmu sudah terhubung dengan 1 pasangan. Tidak bisa terhubung lebih dari 1 pasangan.",
    };
  }

  const store = getAccountsStore();
  const owner = Array.from(store.values()).find(
    (u) => u.pendingPairHash && u.pendingPairHash === normalizedHash
  );

  if (!owner) {
    return { ok: false, error: "Kode hash pasangan tidak ditemukan atau sudah dipakai." };
  }
  if (owner.email === me.email) {
    return { ok: false, error: "Kamu tidak bisa me-redeem kode hash milikmu sendiri." };
  }
  if (owner.pairId && owner.partnerEmail) {
    return { ok: false, error: "Akun pemilik kode hash ini sudah terhubung dengan pasangan lain." };
  }
  if (owner.gender === me.gender) {
    return {
      ok: false,
      error:
        "Pasangan hanya diperbolehkan antara Laki-laki dan Perempuan (tidak dapat terhubung sesama gender).",
    };
  }

  const pairId = `pair-${crypto.randomBytes(4).toString("hex")}`;
  owner.pairId = pairId;
  owner.partnerEmail = me.email;
  owner.pendingPairHash = null;

  me.pairId = pairId;
  me.partnerEmail = owner.email;
  me.pendingPairHash = null;

  // Initialize couple start date to today until updated in Profile -> Pasangan
  const todayIso = `${new Date().toISOString().slice(0, 10)}T00:00:00+07:00`;
  getPairStartDatesStore().set(pairId, todayIso);

  return { ok: true, pairId, partnerName: owner.name };
}

export function getLatestOrderForPair(pairId: string | null): QrisOrderRecord | null {
  if (!pairId) return null;
  const orders = Array.from(getQrisOrdersStore().values())
    .filter((o) => o.pairId === pairId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return orders[0] || null;
}

export function updateAccountPassword(
  email: string,
  currentPassword: string | undefined,
  newPassword: string
): { ok: true } | { ok: false; error: string } {
  if (newPassword.trim().length < 8) {
    return { ok: false, error: "Password baru minimal 8 karakter." };
  }
  const acc = getOrCreateAccount(email);
  if (acc.passwordHash) {
    if (!currentPassword || !verifyUserPinHash(currentPassword, acc.passwordHash)) {
      return { ok: false, error: "Password lama belum cocok." };
    }
  }
  acc.passwordHash = hashUserPin(newPassword.trim());
  return { ok: true };
}

export function setAccountPinHash(
  email: string,
  pin: string
): { ok: true; account: LocalAccountRecord } | { ok: false; error: string } {
  const cleaned = pin.trim();
  if (!/^\d{4,6}$/.test(cleaned)) {
    return { ok: false, error: "PIN harus berupa 4 sampai 6 digit angka." };
  }
  const acc = getOrCreateAccount(email);
  acc.pinHash = hashUserPin(cleaned);
  return { ok: true, account: acc };
}

export function verifyQrisWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.QRIS_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return process.env.NODE_ENV !== "production";
  }
  if (!signatureHeader) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  const a = Buffer.from(signatureHeader.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
