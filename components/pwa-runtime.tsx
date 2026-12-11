"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toLocaleDigits } from "@/lib/i18n/format";
import {
  getTenantQueue,
  markQueueAuthPaused,
  markQueueItemFailed,
  removeQueueItems,
  SYNC_QUEUE_EVENT,
  type SyncQueueItem,
} from "@/lib/offline-db";
import { useLocale } from "./language-provider";

function subscribeOnlineStatus(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return navigator.onLine;
}

function getServerOnlineSnapshot(): boolean {
  return true;
}

export function useOnlineStatus(): boolean {
  return useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );
}

const IOS_INSTALL_DISMISS_KEY = "messy_ios_install_dismissed";
const IOS_BANNER_EVENT = "messy-ios-banner-change";

function subscribeIosBanner(callback: () => void): () => void {
  window.addEventListener(IOS_BANNER_EVENT, callback);
  return () => window.removeEventListener(IOS_BANNER_EVENT, callback);
}

function getIosBannerSnapshot(): boolean {
  try {
    const isIos =
      /iPad|iPhone|iPod/.test(navigator.userAgent) &&
      !(window as unknown as { MSStream?: unknown }).MSStream;
    const isStandalone = window.matchMedia(
      "(display-mode: standalone)"
    ).matches;
    const dismissed =
      window.localStorage.getItem(IOS_INSTALL_DISMISS_KEY) === "1";
    return isIos && !isStandalone && !dismissed;
  } catch {
    return false;
  }
}

function getServerIosBannerSnapshot(): boolean {
  return false;
}

export function PwaRuntime({
  userId,
  messId,
}: {
  userId: string;
  messId: string;
}) {
  const router = useRouter();
  const { locale, t } = useLocale();
  const isOnline = useOnlineStatus();
  const showIosBanner = useSyncExternalStore(
    subscribeIosBanner,
    getIosBannerSnapshot,
    getServerIosBannerSnapshot
  );
  const [queueItems, setQueueItems] = useState<SyncQueueItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const flushingRef = useRef(false);

  const refreshQueue = useCallback(async () => {
    try {
      const items = await getTenantQueue(userId, messId);
      setQueueItems(items);
    } catch {
      // Ignore IndexedDB unavailability in restricted contexts
    }
  }, [userId, messId]);

  const flushQueue = useCallback(async () => {
    if (
      flushingRef.current ||
      typeof navigator === "undefined" ||
      !navigator.onLine
    ) {
      return;
    }

    const items = await getTenantQueue(userId, messId);
    const pending = items.filter((item) => item.status !== "failed");
    if (pending.length === 0) {
      setQueueItems(items);
      return;
    }

    flushingRef.current = true;
    setSyncing(true);
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ops: pending.map((item) => ({
            clientId: item.clientId,
            offlineCreatedAt: item.offlineCreatedAt,
            op: item.op,
          })),
        }),
      });

      if (res.status === 401) {
        await markQueueAuthPaused(userId, messId);
        await refreshQueue();
        return;
      }

      if (!res.ok) {
        return;
      }

      const body = (await res.json()) as {
        results?: Array<{
          clientId: string;
          status: "applied" | "duplicate" | "conflict_skipped" | "rejected";
          error?: string;
        }>;
      };

      const toRemove: string[] = [];
      let hadApplied = false;

      for (const r of body.results ?? []) {
        if (
          r.status === "applied" ||
          r.status === "duplicate" ||
          r.status === "conflict_skipped"
        ) {
          toRemove.push(r.clientId);
          if (r.status === "applied") {
            hadApplied = true;
          }
        } else if (r.status === "rejected") {
          await markQueueItemFailed(r.clientId, r.error ?? "Rejected");
        }
      }

      if (toRemove.length > 0) {
        await removeQueueItems(toRemove);
      }

      await refreshQueue();
      if (hadApplied) {
        router.refresh();
      }
    } finally {
      flushingRef.current = false;
      setSyncing(false);
    }
  }, [userId, messId, refreshQueue, router]);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      await refreshQueue();
      if (isOnline && active) {
        await flushQueue();
      }
    });

    const handleQueueChange = () => {
      void refreshQueue();
      if (navigator.onLine) {
        void flushQueue();
      }
    };

    window.addEventListener(SYNC_QUEUE_EVENT, handleQueueChange);
    return () => {
      active = false;
      window.removeEventListener(SYNC_QUEUE_EVENT, handleQueueChange);
    };
  }, [isOnline, flushQueue, refreshQueue]);

  function dismissIosBanner() {
    try {
      window.localStorage.setItem(IOS_INSTALL_DISMISS_KEY, "1");
      window.dispatchEvent(new CustomEvent(IOS_BANNER_EVENT));
    } catch {
      // Ignore
    }
  }

  const pendingCount = queueItems.filter((q) => q.status === "pending").length;
  const authPausedCount = queueItems.filter(
    (q) => q.status === "auth_paused"
  ).length;
  const failedItems = queueItems.filter((q) => q.status === "failed");

  const showSyncBar =
    !isOnline ||
    syncing ||
    pendingCount > 0 ||
    authPausedCount > 0 ||
    failedItems.length > 0;

  if (!showSyncBar && !showIosBanner) {
    return null;
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-3 space-y-2">
      {showSyncBar ? (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-2 border px-3 py-2 text-xs font-bold ${
            authPausedCount > 0 || failedItems.length > 0
              ? "border-[#C23A2A] bg-[#F9ECEA] text-[#C23A2A]"
              : !isOnline
                ? "border-[#B45309] bg-[#FEF3C7] text-[#B45309]"
                : "border-[#1A1A1A] bg-[#FAF7F0] text-[#1A1A1A]"
          }`}
        >
          <span>
            {authPausedCount > 0
              ? `${t.pwa.sessionExpiredPrefix} ${toLocaleDigits(authPausedCount, locale)} ${t.pwa.changesSavedOffline}`
              : failedItems.length > 0
                ? `${toLocaleDigits(failedItems.length, locale)} ${t.pwa.rejectedPrefix} ${failedItems[0]?.error ?? t.pwa.checkMonthLock}`
                : !isOnline
                  ? pendingCount > 0
                    ? `${t.pwa.offlineQueuedPrefix} ${toLocaleDigits(pendingCount, locale)} ${t.pwa.queuedSuffix}`
                    : t.pwa.offlineIdle
                  : syncing
                    ? `${t.pwa.syncingPrefix} ${toLocaleDigits(pendingCount + authPausedCount, locale)} ${t.pwa.changesSuffix}`
                    : `${toLocaleDigits(pendingCount, locale)} ${t.pwa.waitingSuffix}`}
          </span>

          <div className="flex items-center gap-2">
            {authPausedCount > 0 ? (
              <Link
                href="/login"
                className="border border-[#C23A2A] bg-[#C23A2A] px-2.5 py-1 text-[11px] font-bold uppercase text-[#FAF7F0]"
              >
                {t.pwa.signIn}
              </Link>
            ) : null}

            {failedItems.length > 0 ? (
              <button
                type="button"
                onClick={() =>
                  removeQueueItems(failedItems.map((item) => item.clientId))
                }
                className="cursor-pointer border border-[#C23A2A] bg-[#FAF7F0] px-2 py-0.5 text-[11px] font-bold uppercase text-[#C23A2A]"
              >
                {t.pwa.dismiss}
              </button>
            ) : null}

            {isOnline && pendingCount > 0 && !syncing ? (
              <button
                type="button"
                onClick={() => flushQueue()}
                className="cursor-pointer border border-[#1A1A1A] bg-[#F3EEE3] px-2.5 py-1 text-[11px] font-bold uppercase text-[#1A1A1A]"
              >
                {t.pwa.syncNow}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {showIosBanner ? (
        <div className="flex items-center justify-between gap-3 border border-[#1A1A1A] bg-[#FAF7F0] px-3 py-2 text-xs text-[#1A1A1A]">
          <span>{t.pwa.iosInstall}</span>
          <button
            type="button"
            onClick={dismissIosBanner}
            className="cursor-pointer border border-[#B7B7B7] px-2 py-0.5 text-[11px] font-bold uppercase text-[#6B6B6B] hover:border-[#1A1A1A] hover:text-[#1A1A1A]"
          >
            {t.pwa.hide}
          </button>
        </div>
      ) : null}
    </div>
  );
}
