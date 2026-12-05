import type { DbClient } from "./index";
import { auditLogs } from "./schema";

type TxClient = Parameters<Parameters<DbClient["transaction"]>[0]>[0];

export type AuditEntryInput = {
  messId: string;
  actorUserId: string;
  action: "CREATE" | "UPDATE" | "DELETE";
  targetTable: string;
  targetId: string;
  oldData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
  reason?: string | null;
  offlineCreatedAt?: Date | null;
};

export async function recordAuditLog(
  tx: TxClient | DbClient,
  entry: AuditEntryInput
): Promise<void> {
  await tx.insert(auditLogs).values({
    messId: entry.messId,
    actorUserId: entry.actorUserId,
    action: entry.action,
    targetTable: entry.targetTable,
    targetId: entry.targetId,
    oldData: entry.oldData ?? null,
    newData: entry.newData ?? null,
    reason: entry.reason ?? null,
    offlineCreatedAt: entry.offlineCreatedAt ?? null,
  });
}
