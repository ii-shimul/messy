import { Suspense } from "react";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { markNotificationsReadAction } from "@/app/actions/meals";
import { PushToggle } from "@/components/push-toggle";
import { db } from "@/db";
import {
  auditLogs,
  messMembers,
  months,
  notifications,
  users,
} from "@/db/schema";
import { requireMessContext } from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { formatPaisa } from "@/lib/money";
import { getCachedDhakaToday } from "@/lib/queries";
import {
  AuditLogFeed,
  ManagerGovernancePanel,
} from "./history-controls-client";

function formatDhakaTimestamp(date: Date): string {
  return date.toLocaleString("en-US", {
    timeZone: "Asia/Dhaka",
    month: "short",
    day: "2-digit",
    hour: "numeric",
    minute: "2-digit",
  });
}

function summarizeAuditPayload(
  targetTable: string,
  oldData: unknown,
  newData: unknown
): string {
  const n =
    typeof newData === "object" && newData !== null
      ? (newData as Record<string, unknown>)
      : null;
  const o =
    typeof oldData === "object" && oldData !== null
      ? (oldData as Record<string, unknown>)
      : null;

  if (targetTable === "meals" && n) {
    const mealType = typeof n.mealType === "string" ? n.mealType : "meal";
    const date = typeof n.date === "string" ? n.date : "";
    const targetName =
      typeof n.targetName === "string" ? `${n.targetName}'s ` : "";
    const prevCount = o && typeof o.count === "number" ? o.count : 0;
    const nextCount = typeof n.count === "number" ? n.count : 0;
    return `${targetName}${mealType} (${date}): ${prevCount} → ${nextCount}`;
  }

  const data = n ?? o;
  if (!data) return targetTable;

  if (targetTable === "bazar_expenses") {
    const paidBy =
      typeof data.paidByName === "string" ? data.paidByName : "Member";
    const amt =
      typeof data.amountPaisa === "number"
        ? formatPaisa(data.amountPaisa)
        : "0.00 BDT";
    const src = data.paidFrom === "personal" ? "Own Pocket" : "Mess Fund";
    const date = typeof data.date === "string" ? data.date : "";
    return `bazar (${date}): ${paidBy} · ${amt} (${src})`;
  }

  if (targetTable === "deposits") {
    const member =
      typeof data.memberName === "string" ? data.memberName : "Member";
    const amt =
      typeof data.amountPaisa === "number"
        ? formatPaisa(data.amountPaisa)
        : "0.00 BDT";
    const date = typeof data.date === "string" ? data.date : "";
    return `deposit (${date}): ${member} +${amt}`;
  }

  if (targetTable === "bills") {
    const title = typeof data.title === "string" ? data.title : "Bill";
    const amt =
      typeof data.totalAmountPaisa === "number"
        ? formatPaisa(data.totalAmountPaisa)
        : "0.00 BDT";
    const month = typeof data.month === "string" ? data.month : "";
    return `bill (${month}): ${title} · ${amt}`;
  }

  if (targetTable === "bazar_schedule") {
    if (typeof data.dateA === "string" && typeof data.dateB === "string") {
      return `swap: ${data.dateA} ↔ ${data.dateB}`;
    }
    const date = typeof data.date === "string" ? data.date : "";
    const shopper =
      typeof data.assignedName === "string" ? data.assignedName : "Shopper";
    const status = typeof data.status === "string" ? ` [${data.status}]` : "";
    return `bazar duty (${date}): ${shopper}${status}`;
  }

  if (targetTable === "shopping_list") {
    const item = typeof data.itemName === "string" ? data.itemName : "item";
    const bought =
      typeof data.isBought === "boolean"
        ? data.isBought
          ? " [bought]"
          : " [open]"
        : "";
    return `shopping: ${item}${bought}`;
  }

  if (targetTable === "months") {
    const month = typeof data.month === "string" ? data.month : "";
    const archived =
      typeof data.archivedShoppingCount === "number"
        ? ` (archived ${data.archivedShoppingCount} bought)`
        : "";
    return `closed ${month}${archived}`;
  }

  if (targetTable === "mess_members") {
    if (typeof data.newManager === "string") {
      return `manager → ${data.newManager}`;
    }
    if (data.inviteReissued) {
      return "re-issued invite";
    }
    if (data.accountActivated || data.status === "active") {
      const name = typeof data.name === "string" ? ` (${data.name})` : "";
      return `active member${name}`;
    }
    if (typeof data.name === "string" && data.status === "pending") {
      return `invited ${data.name}`;
    }
    if (typeof data.status === "string") {
      return `member → ${data.status}`;
    }
    return "members";
  }

  if (targetTable === "messes") {
    const messName =
      typeof data.messName === "string"
        ? data.messName
        : typeof data.name === "string"
          ? data.name
          : "mess";
    return `created mess ${messName}`;
  }

  return targetTable;
}

async function fetchMessAuditLogs(messId: string) {
  "use cache";
  cacheLife("messData");
  cacheTag(messTags.history(messId));

  const logRows = await db
    .select({
      id: auditLogs.id,
      actorName: users.name,
      action: auditLogs.action,
      targetTable: auditLogs.targetTable,
      reason: auditLogs.reason,
      oldData: auditLogs.oldData,
      newData: auditLogs.newData,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .innerJoin(users, eq(auditLogs.actorUserId, users.id))
    .where(eq(auditLogs.messId, messId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(60);

  return logRows.map((log) => ({
    id: log.id,
    actorName: log.actorName,
    action: log.action,
    targetTable: log.targetTable,
    reason: log.reason,
    summary: summarizeAuditPayload(log.targetTable, log.oldData, log.newData),
    createdAtLabel: formatDhakaTimestamp(log.createdAt),
  }));
}

async function fetchUserNotifications(messId: string, userId: string) {
  "use cache";
  cacheLife("messData");
  cacheTag(messTags.alerts(messId, userId), messTags.messAlerts(messId));

  const alertRows = await db
    .select({
      id: notifications.id,
      message: notifications.message,
      isRead: notifications.isRead,
      createdAt: notifications.createdAt,
      unreadCount: sql<number>`coalesce(sum(case when ${notifications.isRead} = false then 1 else 0 end) over(), 0)::int`,
    })
    .from(notifications)
    .where(
      and(
        eq(notifications.messId, messId),
        eq(notifications.recipientUserId, userId)
      )
    )
    .orderBy(desc(notifications.createdAt))
    .limit(20);

  return {
    unreadCount: Number(alertRows[0]?.unreadCount ?? 0),
    alerts: alertRows.map((alert) => ({
      id: alert.id,
      message: alert.message,
      isRead: alert.isRead,
      createdAtLabel: formatDhakaTimestamp(alert.createdAt),
    })),
  };
}

async function fetchGovernanceData(messId: string) {
  "use cache";
  cacheLife("messData");
  cacheTag(messTags.meals(messId), messTags.members(messId));

  const [closedRows, candidateRows] = await Promise.all([
    db
      .select({
        month: months.month,
        closedByName: users.name,
      })
      .from(months)
      .leftJoin(users, eq(months.closedBy, users.id))
      .where(and(eq(months.messId, messId), eq(months.status, "closed")))
      .orderBy(desc(months.month))
      .limit(12),
    db
      .select({
        userId: users.id,
        name: users.name,
      })
      .from(messMembers)
      .innerJoin(users, eq(messMembers.userId, users.id))
      .where(
        and(
          eq(messMembers.messId, messId),
          eq(messMembers.status, "active"),
          eq(messMembers.role, "member")
        )
      )
      .orderBy(asc(messMembers.createdAt)),
  ]);

  return {
    closedMonths: closedRows,
    transferCandidates: candidateRows,
  };
}

async function HistoryContent() {
  const [context, today] = await Promise.all([
    requireMessContext(),
    getCachedDhakaToday(),
  ]);
  const isManager = context.membership.role === "manager";

  const [{ unreadCount, alerts }, logRows, governance] = await Promise.all([
    fetchUserNotifications(context.mess.id, context.user.id),
    fetchMessAuditLogs(context.mess.id),
    isManager
      ? fetchGovernanceData(context.mess.id)
      : Promise.resolve({ closedMonths: [], transferCandidates: [] }),
  ]);

  return (
    <div className="space-y-5">
      {isManager ? (
        <>
          <section className="border border-[#1A1A1A] bg-[#FAF7F0] p-4">
            <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
              Push Alerts
            </h2>
            <p className="mt-1 text-xs text-[#6B6B6B]">
              Get notified when a member changes a meal.
            </p>
            <div className="mt-3">
              <PushToggle />
            </div>
          </section>

          <ManagerGovernancePanel
            messId={context.mess.id}
            currentMonth={today.slice(0, 7)}
            closedMonths={governance.closedMonths}
            candidates={governance.transferCandidates}
          />
        </>
      ) : null}

      {isManager || alerts.length > 0 ? (
        <section className="border border-[#D6CFC0] bg-[#FAF7F0]">
          <div className="flex items-center justify-between border-b border-[#D6CFC0] px-4 py-3">
            <h2 className="font-serif text-base font-bold text-[#1A1A1A]">
              Notifications ({unreadCount} unread)
            </h2>
            {unreadCount > 0 ? (
              <form action={markNotificationsReadAction}>
                <input type="hidden" name="messId" value={context.mess.id} />
                <button
                  type="submit"
                  className="cursor-pointer border border-[#1A1A1A] bg-[#F3EEE3] px-2.5 py-1 text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-[#FAF7F0]"
                >
                  Mark All Read
                </button>
              </form>
            ) : null}
          </div>

          {alerts.length === 0 ? (
            <p className="px-4 py-4 text-sm text-[#6B6B6B]">
              No notifications yet.
            </p>
          ) : (
            <ul className="divide-y divide-[#D6CFC0]">
              {alerts.map((alert) => (
                <li
                  key={alert.id}
                  className={`cv-auto px-4 py-3 text-sm ${
                    alert.isRead ? "bg-[#FAF7F0]" : "bg-[#F9ECEA]"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium text-[#1A1A1A]">
                      {alert.message}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-[#6B6B6B] tabular-nums">
                      {alert.createdAtLabel}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <AuditLogFeed logs={logRows} />
    </div>
  );
}

export default function HistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-24 border border-[#D6CFC0] bg-[#FAF7F0]" />
          <div className="h-64 border border-[#D6CFC0] bg-[#FAF7F0]" />
        </div>
      }
    >
      <HistoryContent />
    </Suspense>
  );
}
