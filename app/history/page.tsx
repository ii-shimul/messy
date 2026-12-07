import { Suspense } from "react";
import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { markNotificationsReadAction } from "@/app/actions/meals";
import { AppShell } from "@/components/app-shell";
import { PushToggle } from "@/components/push-toggle";
import { db } from "@/db";
import { auditLogs, notifications, users } from "@/db/schema";
import { requireMessContext } from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { formatPaisa } from "@/lib/money";
import { getDhakaToday } from "@/lib/time";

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
    .limit(40);

  return logRows.map((log) => ({
    id: log.id,
    actorName: log.actorName,
    action: log.action,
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

async function HistoryContent() {
  const context = await requireMessContext();
  const today = getDhakaToday();
  const [{ unreadCount, alerts }, logRows] = await Promise.all([
    fetchUserNotifications(context.mess.id, context.user.id),
    fetchMessAuditLogs(context.mess.id),
  ]);
  const isManager = context.membership.role === "manager";

  return (
    <AppShell context={context} today={today} unreadCount={unreadCount}>
      <div className="space-y-5">
        {isManager ? (
          <section className="border border-[#1A1A1A] bg-[#FAF7F0] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
                Manager Controls &amp; Push Alerts
              </h2>
              <Link
                href="/members"
                className="border border-[#1A1A1A] bg-[#FAF7F0] px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] hover:bg-[#F3EEE3]"
              >
                Manage Members
              </Link>
            </div>
            <p className="mt-1 text-xs text-[#6B6B6B]">
              Receive push alerts whenever a member edits a meal or switch.
            </p>
            <div className="mt-3">
              <PushToggle />
            </div>
          </section>
        ) : null}

        {isManager || alerts.length > 0 ? (
          <section className="border border-[#D6CFC0] bg-[#FAF7F0]">
            <div className="flex items-center justify-between border-b border-[#D6CFC0] px-4 py-3">
              <h2 className="font-serif text-base font-bold text-[#1A1A1A]">
                Meal Edit Notifications ({unreadCount} unread)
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

        <section className="border border-[#1A1A1A] bg-[#FAF7F0]">
          <div className="border-b border-[#D6CFC0] px-4 py-3">
            <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
              Permanent Audit Log
            </h2>
            <p className="text-xs text-[#6B6B6B]">
              Immutable record of edits in {context.mess.name}.
            </p>
          </div>

          {logRows.length === 0 ? (
            <p className="px-4 py-4 text-sm text-[#6B6B6B]">
              No audit entries recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-[#D6CFC0]">
              {logRows.map((log) => (
                <li key={log.id} className="cv-auto px-4 py-3 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="border border-[#1A1A1A] bg-[#F3EEE3] px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase text-[#1A1A1A]">
                        {log.action}
                      </span>
                      <span className="font-bold text-[#1A1A1A]">
                        {log.actorName}
                      </span>
                      <span className="font-mono text-xs text-[#1A1A1A]">
                        {log.summary}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#6B6B6B] tabular-nums">
                      {log.createdAtLabel}
                    </span>
                  </div>
                  {log.reason ? (
                    <p className="mt-1 text-xs text-[#6B6B6B]">
                      Reason: {log.reason}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}

export default function HistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#F3EEE3] px-4 py-6">
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="h-20 border border-[#D6CFC0] bg-[#FAF7F0]" />
            <div className="h-64 border border-[#D6CFC0] bg-[#FAF7F0]" />
          </div>
        </div>
      }
    >
      <HistoryContent />
    </Suspense>
  );
}
