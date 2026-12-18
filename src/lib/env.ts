import type { MascotRole, PartnerKey, PartnerProfile } from "@/types";

export interface AppConfig {
  partnerA: {
    key: "partner_a";
    name: string;
    role: MascotRole;
    pin: string;
  };
  partnerB: {
    key: "partner_b";
    name: string;
    role: MascotRole;
    pin: string;
  };
  startDate: string;
  sessionSecret: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
  vapidPublicKey: string;
  vapidPrivateKey: string;
  vapidSubject: string;
  isSupabaseConfigured: boolean;
  isPushConfigured: boolean;
}

function parseRole(value: string | undefined, fallback: MascotRole): MascotRole {
  return value === "him" || value === "her" ? value : fallback;
}

export function getAppConfig(): AppConfig {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || "";
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY?.trim() || "";

  return {
    partnerA: {
      key: "partner_a",
      name: process.env.PARTNER_A_NAME?.trim() || "H",
      role: parseRole(process.env.PARTNER_A_ROLE, "him"),
      pin: process.env.PARTNER_A_PIN?.trim() || "1234",
    },
    partnerB: {
      key: "partner_b",
      name: process.env.PARTNER_B_NAME?.trim() || "T",
      role: parseRole(process.env.PARTNER_B_ROLE, "her"),
      pin: process.env.PARTNER_B_PIN?.trim() || "5678",
    },
    startDate:
      process.env.RELATIONSHIP_START_DATE?.trim() || "2024-05-12T00:00:00+07:00",
    sessionSecret:
      process.env.SESSION_SECRET?.trim() ||
      "hnt-soft-pink-lily-dev-session-secret-change-me",
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceRoleKey,
    vapidPublicKey,
    vapidPrivateKey,
    vapidSubject: process.env.VAPID_SUBJECT?.trim() || "mailto:hnt@example.com",
    isSupabaseConfigured: Boolean(supabaseUrl && supabaseServiceRoleKey),
    isPushConfigured: Boolean(vapidPublicKey && vapidPrivateKey),
  };
}

export function getPartnerProfile(partnerKey: PartnerKey): PartnerProfile {
  const cfg = getAppConfig();
  const isA = partnerKey === "partner_a";
  const self = isA ? cfg.partnerA : cfg.partnerB;
  const other = isA ? cfg.partnerB : cfg.partnerA;

  return {
    partnerKey,
    name: self.name,
    role: self.role,
    partnerName: other.name,
    partnerRole: other.role,
    startDate: cfg.startDate,
    isDemoMode:
      !cfg.isSupabaseConfigured &&
      !(process.env.MYSQL_HOST?.trim() && process.env.MYSQL_DATABASE?.trim()),
  };
}

export function getOtherPartnerKey(partnerKey: PartnerKey): PartnerKey {
  return partnerKey === "partner_a" ? "partner_b" : "partner_a";
}
