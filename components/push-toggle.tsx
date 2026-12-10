"use client";

import { useEffect, useState } from "react";

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return buffer;
}

export function PushToggle() {
  const [status, setStatus] = useState<
    "checking" | "unsupported" | "unsubscribed" | "subscribed" | "busy"
  >("checking");
  const [message, setMessage] = useState<string | null>(null);

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

  useEffect(() => {
    let active = true;
    async function check() {
      if (
        typeof window === "undefined" ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window) ||
        !vapidPublicKey
      ) {
        if (active) setStatus("unsupported");
        return;
      }

      try {
        const reg = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
        const existing = await reg.pushManager.getSubscription();
        if (active) {
          setStatus(existing ? "subscribed" : "unsubscribed");
        }
      } catch {
        if (active) setStatus("unsupported");
      }
    }
    check();
    return () => {
      active = false;
    };
  }, [vapidPublicKey]);

  async function handleEnable() {
    setStatus("busy");
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus("unsubscribed");
        setMessage("Notification permission denied in browser settings.");
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      });
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });

      if (!res.ok) {
        throw new Error("Failed to save push subscription");
      }

      setStatus("subscribed");
      setMessage("Push alerts enabled on this device.");
    } catch {
      setStatus("unsubscribed");
      setMessage("Could not enable push alerts on this browser.");
    }
  }

  async function handleDisable() {
    setStatus("busy");
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setStatus("unsubscribed");
      setMessage("Push alerts disabled on this device.");
    } catch {
      setStatus("subscribed");
      setMessage("Failed to remove push subscription.");
    }
  }

  if (status === "checking") {
    return (
      <span className="text-xs font-medium text-[#6B6B6B]">
        Checking push support...
      </span>
    );
  }

  if (status === "unsupported") {
    return (
      <p className="text-xs text-[#6B6B6B]">
        Web Push requires HTTPS and a supported browser (on iOS 16.4+, add to
        Home Screen first).
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        {status === "subscribed" ? (
          <button
            type="button"
            onClick={handleDisable}
            className="cursor-pointer border border-[#1A1A1A] bg-[#FAF7F0] px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] hover:bg-[#F3EEE3]"
          >
            Disable Device Push
          </button>
        ) : (
          <button
            type="button"
            disabled={status === "busy"}
            onClick={handleEnable}
            className="cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#FAF7F0] hover:bg-[#1A1A1A] hover:border-[#1A1A1A] disabled:opacity-60"
          >
            {status === "busy" ? "Enabling..." : "Enable Push Alerts"}
          </button>
        )}

        <span
          className={`border px-2 py-0.5 text-[11px] font-bold tracking-[0.08em] uppercase ${
            status === "subscribed"
              ? "border-[#2B6A45] bg-[#EAF3ED] text-[#2B6A45]"
              : "border-[#B7B7B7] bg-[#F3EEE3] text-[#6B6B6B]"
          }`}
        >
          {status === "subscribed" ? "SUBSCRIBED" : "OFF"}
        </span>
      </div>

      {message ? (
        <p className="text-xs text-[#6B6B6B]">{message}</p>
      ) : null}
    </div>
  );
}
