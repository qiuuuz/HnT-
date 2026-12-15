import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getAppConfig } from "@/lib/env";

let adminClient: SupabaseClient | null = null;
let browserClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient | null {
  const cfg = getAppConfig();
  if (!cfg.isSupabaseConfigured) return null;
  if (!adminClient) {
    adminClient = createClient(cfg.supabaseUrl, cfg.supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}

export function getSupabaseBrowser(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  if (!browserClient) {
    browserClient = createClient(url, anon, {
      realtime: { params: { eventsPerSecond: 5 } },
    });
  }
  return browserClient;
}

export type RealtimeEventType =
  | "notes_changed"
  | "gallery_changed"
  | "ping_received"
  | "wardrobe_changed";

/**
 * Publishes a lightweight Realtime Broadcast event on the shared couple-room channel
 * using the Supabase Realtime HTTP broadcast endpoint (no persistent socket needed on serverless).
 */
export async function publishRealtimeEvent(
  event: RealtimeEventType,
  payload: Record<string, unknown> = {}
): Promise<void> {
  const cfg = getAppConfig();
  if (!cfg.isSupabaseConfigured) return;

  try {
    await fetch(`${cfg.supabaseUrl}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.supabaseServiceRoleKey,
        Authorization: `Bearer ${cfg.supabaseServiceRoleKey}`,
      },
      body: JSON.stringify({
        messages: [
          {
            topic: "realtime:couple-room",
            event,
            payload,
          },
        ],
      }),
    });
  } catch {
    // Non-blocking: realtime broadcast is best-effort
  }
}
