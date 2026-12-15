import webpush from "web-push";
import { getAppConfig } from "@/lib/env";
import { deletePushSubscriptionByEndpoint, listPushSubscriptions } from "@/lib/store";
import type { PartnerKey } from "@/types";

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
}

let vapidInitialized = false;

function ensureVapid(): boolean {
  const cfg = getAppConfig();
  if (!cfg.isPushConfigured) return false;
  if (!vapidInitialized) {
    webpush.setVapidDetails(cfg.vapidSubject, cfg.vapidPublicKey, cfg.vapidPrivateKey);
    vapidInitialized = true;
  }
  return true;
}

export async function sendPushToPartner(
  targetPartner: PartnerKey,
  payload: PushPayload
): Promise<void> {
  if (!ensureVapid()) return;

  const subs = await listPushSubscriptions(targetPartner);
  if (subs.length === 0) return;

  const notificationBody = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || "/",
    tag: payload.tag || "hnt-notification",
    icon: payload.icon || "/mascot/couple.png",
  });

  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          notificationBody
        );
      } catch (err: unknown) {
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? (err as { statusCode?: number }).statusCode
            : undefined;
        if (statusCode === 404 || statusCode === 410) {
          await deletePushSubscriptionByEndpoint(sub.endpoint);
        }
      }
    })
  );
}
