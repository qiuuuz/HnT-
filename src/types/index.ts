export type PartnerKey = "partner_a" | "partner_b";
export type MascotRole = "him" | "her";

export const MASCOT_ASSET_VERSION = "v2";

export type MascotExpression =
  | "01-happy"
  | "02-love"
  | "03-kangen"
  | "04-laugh"
  | "05-shy"
  | "06-sad"
  | "07-angry"
  | "08-surprised"
  | "09-excited"
  | "10-sleepy"
  | "11-wink"
  | "12-kiss"
  | "13-cool"
  | "14-confused"
  | "15-hungry"
  | "16-silly"
  | "17-proud"
  | "18-nervous"
  | "19-crying"
  | "20-bliss";

export const ALL_MASCOT_EXPRESSIONS: {
  value: MascotExpression;
  label: string;
}[] = [
  { value: "01-happy", label: "Senang" },
  { value: "02-love", label: "Sayang" },
  { value: "03-kangen", label: "Kangen" },
  { value: "04-laugh", label: "Ketawa" },
  { value: "05-shy", label: "Malu" },
  { value: "06-sad", label: "Sedih" },
  { value: "07-angry", label: "Ngambek" },
  { value: "08-surprised", label: "Kaget" },
  { value: "09-excited", label: "Semangat" },
  { value: "10-sleepy", label: "Ngantuk" },
  { value: "11-wink", label: "Kedip" },
  { value: "12-kiss", label: "Cium" },
  { value: "13-cool", label: "Keren" },
  { value: "14-confused", label: "Bingung" },
  { value: "15-hungry", label: "Lapar" },
  { value: "16-silly", label: "Iseng" },
  { value: "17-proud", label: "Bangga" },
  { value: "18-nervous", label: "Gugup" },
  { value: "19-crying", label: "Nangis" },
  { value: "20-bliss", label: "Bahagia" },
];

export interface PartnerProfile {
  partnerKey: PartnerKey;
  name: string;
  role: MascotRole;
  partnerName: string;
  partnerRole: MascotRole;
  startDate: string;
  isDemoMode: boolean;
  isPaired?: boolean;
}

export type NoteColorVariant = "lily" | "cream" | "sage" | "blush";

export interface NoteItem {
  id: string;
  author_key: PartnerKey;
  title: string;
  content: string;
  mood: MascotExpression;
  color_variant: NoteColorVariant;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
}

export interface FolderItem {
  id: string;
  name: string;
  created_by: PartnerKey;
  delete_requested_by: PartnerKey | null;
  delete_requested_at: string | null;
  created_at: string;
  photo_count?: number;
}

export interface PhotoItem {
  id: string;
  folder_id: string | null;
  storage_path: string;
  url: string;
  caption: string;
  taken_at: string | null;
  uploaded_by: PartnerKey;
  delete_requested_by: PartnerKey | null;
  delete_requested_at: string | null;
  created_at: string;
}

export interface PingItem {
  id: string;
  sender_key: PartnerKey;
  emoji: string;
  label: string;
  expression: MascotExpression;
  created_at: string;
}

export interface PushSubscriptionRecord {
  id: string;
  partner_key: PartnerKey;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at: string;
}

export interface CoupleSpaceRecord {
  id: string;
  name: string;
  start_date: string;
  status: "active" | "suspended";
  created_at: string;
}

export interface CoupleUserRecord {
  id: string;
  space_id: string;
  email: string;
  display_name: string;
  partner_slot: PartnerKey;
  mascot_preset: "him" | "her" | "custom";
  custom_mascot_url: string | null;
  has_pin: boolean;
  status: "approved" | "suspended";
  created_at: string;
}

export interface AccessRequestRecord {
  id: string;
  pair_hash: string;
  requester_email: string;
  partner_email: string | null;
  reference_photo_url: string;
  partner_photo_url: string | null;
  payment_proof_url: string;
  pair_redeemed_at: string | null;
  status: "pending" | "approved" | "rejected";
  dev_note: string;
  created_at: string;
  reviewed_at: string | null;
}

export interface AuditLogRecord {
  id: string;
  space_id: string | null;
  actor_email: string;
  event_type: string;
  summary: string;
  created_at: string;
}

export interface PingPreset {
  id: string;
  emoji: string;
  label: string;
  message: string;
  expression: MascotExpression;
}

export const PING_PRESETS: PingPreset[] = [
  {
    id: "kangen",
    emoji: "🥺",
    label: "Kangen",
    message: "lagi kangen banget sama kamu!",
    expression: "03-kangen",
  },
  {
    id: "love",
    emoji: "💗",
    label: "Sayang",
    message: "kirim pelukan & sayang penuh buat kamu!",
    expression: "02-love",
  },
  {
    id: "shy",
    emoji: "🌸",
    label: "Peluk",
    message: "pengen dipeluk erat-erat~",
    expression: "05-shy",
  },
  {
    id: "excited",
    emoji: "✨",
    label: "Semangat",
    message: "semangat ya hari ini, aku selalu dukung kamu!",
    expression: "09-excited",
  },
  {
    id: "laugh",
    emoji: "🤭",
    label: "Hehe",
    message: "colek dikit biar kamu senyum~",
    expression: "04-laugh",
  },
  {
    id: "sleepy",
    emoji: "🌙",
    label: "Istirahat",
    message: "jangan lupa makan & istirahat cukup ya!",
    expression: "10-sleepy",
  },
];
