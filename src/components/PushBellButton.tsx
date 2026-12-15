"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushBellButton() {
  const [status, setStatus] = useState<
    "idle" | "subscribed" | "unsupported" | "denied" | "loading"
  >("idle");
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      setStatus("unsupported");
      return;
    }

    if (Notification.permission === "denied") {
      setStatus("denied");
      return;
    }

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub) setStatus("subscribed");
      })
      .catch(() => {});
  }, []);

  async function togglePush() {
    setHint(null);
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      setHint("Isi VAPID key di .env.local untuk aktifkan notif HP.");
      return;
    }

    setStatus("loading");
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      const existing = await reg.pushManager.getSubscription();

      if (existing) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        });
        await existing.unsubscribe();
        setStatus("idle");
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus("denied");
        return;
      }

      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });

      const json = subscription.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: json.keys,
        }),
      });

      if (!res.ok) throw new Error("Gagal menyimpan notifikasi");
      setStatus("subscribed");
    } catch {
      setStatus("idle");
      setHint("Gagal mengaktifkan notifikasi di browser ini.");
    }
  }

  if (status === "unsupported") return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={togglePush}
        disabled={status === "loading" || status === "denied"}
        title={
          status === "subscribed"
            ? "Notifikasi aktif (klik untuk matikan)"
            : status === "denied"
              ? "Izin notifikasi diblokir di pengaturan browser"
              : "Aktifkan notifikasi HP"
        }
        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
          status === "subscribed"
            ? "bg-[#eef4ef] text-[#2f573a]"
            : status === "denied"
              ? "bg-[#f5f3ee] text-[#9b9790]"
              : "bg-[#f3c6d3] text-[#111111] hover:bg-[#ebb4c4]"
        }`}
      >
        {status === "subscribed" ? (
          <>
            <BellRing className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Notif Aktif</span>
          </>
        ) : status === "denied" ? (
          <>
            <BellOff className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Diblokir</span>
          </>
        ) : (
          <>
            <Bell className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {status === "loading" ? "Menyambung..." : "Aktifkan Notif"}
            </span>
          </>
        )}
      </button>

      {hint && (
        <div className="clay-surface absolute right-0 top-10 z-30 w-56 p-3 text-[11px] text-[#5c5954]">
          {hint}
        </div>
      )}
    </div>
  );
}
