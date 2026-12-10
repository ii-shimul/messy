"use client";

import Dexie, { type Table } from "dexie";

export type OfflineSyncOp =
  | {
      type: "meal_toggle";
      messId: string;
      date: string;
      mealType: "lunch" | "dinner";
      nextValue: boolean;
    }
  | {
      type: "meal_upsert";
      messId: string;
      targetUserId: string;
      date: string;
      mealType: "lunch" | "dinner";
      count: number;
      reason: string;
    }
  | {
      type: "shopping_add";
      messId: string;
      itemId: string;
      itemName: string;
      quantity?: string;
    }
  | {
      type: "shopping_toggle";
      messId: string;
      itemId: string;
      nextBought: boolean;
    }
  | {
      type: "bazar_expense_add";
      messId: string;
      expenseId: string;
      date: string;
      amount: string;
      paidByUserId: string;
      paidFrom: "mess_fund" | "personal";
      notes?: string;
    }
  | {
      type: "deposit_add";
      messId: string;
      depositId: string;
      userId: string;
      amount: string;
      date: string;
      note?: string;
    };

export type SyncQueueItem = {
  clientId: string;
  userId: string;
  messId: string;
  createdAt: number;
  offlineCreatedAt: string;
  status: "pending" | "auth_paused" | "failed";
  error?: string;
  op: OfflineSyncOp;
};

export type TenantSnapshotRecord = {
  key: string;
  userId: string;
  messId: string;
  updatedAt: number;
  payload: unknown;
};

export const SYNC_QUEUE_EVENT = "messy-sync-queue-change";

class MessyOfflineDb extends Dexie {
  syncQueue!: Table<SyncQueueItem, string>;
  snapshots!: Table<TenantSnapshotRecord, string>;

  constructor() {
    super("messy_offline_v1");
    this.version(1).stores({
      syncQueue: "clientId, [userId+messId+createdAt], status",
      snapshots: "key, [userId+messId]",
    });
  }
}

let dbInstance: MessyOfflineDb | null = null;

export function getOfflineDb(): MessyOfflineDb | null {
  if (typeof window === "undefined") {
    return null;
  }
  if (!dbInstance) {
    dbInstance = new MessyOfflineDb();
  }
  return dbInstance;
}

export function dispatchSyncQueueChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SYNC_QUEUE_EVENT));
  }
}

export async function enqueueOfflineOp(
  userId: string,
  op: OfflineSyncOp
): Promise<SyncQueueItem | null> {
  const db = getOfflineDb();
  if (!db) return null;

  const now = Date.now();
  const item: SyncQueueItem = {
    clientId: crypto.randomUUID(),
    userId,
    messId: op.messId,
    createdAt: now,
    offlineCreatedAt: new Date(now).toISOString(),
    status: "pending",
    op,
  };

  await db.syncQueue.put(item);
  dispatchSyncQueueChange();
  return item;
}

export async function getTenantQueue(
  userId: string,
  messId: string
): Promise<SyncQueueItem[]> {
  const db = getOfflineDb();
  if (!db) return [];

  return db.syncQueue
    .where("[userId+messId+createdAt]")
    .between([userId, messId, Dexie.minKey], [userId, messId, Dexie.maxKey])
    .toArray();
}

export async function markQueueAuthPaused(
  userId: string,
  messId: string
): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;

  const items = await getTenantQueue(userId, messId);
  await db.syncQueue.bulkPut(
    items.map((item) => ({ ...item, status: "auth_paused" as const }))
  );
  dispatchSyncQueueChange();
}

export async function removeQueueItems(clientIds: string[]): Promise<void> {
  const db = getOfflineDb();
  if (!db || clientIds.length === 0) return;

  await db.syncQueue.bulkDelete(clientIds);
  dispatchSyncQueueChange();
}

export async function markQueueItemFailed(
  clientId: string,
  error: string
): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;

  await db.syncQueue.update(clientId, { status: "failed", error });
  dispatchSyncQueueChange();
}

export async function clearTenantOfflineData(
  userId: string,
  messId?: string
): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;

  if (messId) {
    const queue = await getTenantQueue(userId, messId);
    if (queue.length > 0) {
      await db.syncQueue.bulkDelete(queue.map((q) => q.clientId));
    }
    await db.snapshots
      .where("[userId+messId]")
      .equals([userId, messId])
      .delete();
  } else {
    const allQueue = await db.syncQueue.toArray();
    const userQueueIds = allQueue
      .filter((q) => q.userId === userId)
      .map((q) => q.clientId);
    if (userQueueIds.length > 0) {
      await db.syncQueue.bulkDelete(userQueueIds);
    }
    const allSnaps = await db.snapshots.toArray();
    const userSnapKeys = allSnaps
      .filter((s) => s.userId === userId)
      .map((s) => s.key);
    if (userSnapKeys.length > 0) {
      await db.snapshots.bulkDelete(userSnapKeys);
    }
  }
  dispatchSyncQueueChange();
}
