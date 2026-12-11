import { Suspense } from "react";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { MemberMealSettingToggle } from "@/components/member-meal-setting-toggle";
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
import {
  formatBazarStatus,
  formatMemberStatus,
  formatMoney,
  toLocaleDigits,
} from "@/lib/i18n/format";
import { formatPaisa } from "@/lib/money";
import { getCachedDhakaToday } from "@/lib/queries";
import {
  AuditLogFeed,
  ManagerGovernancePanel,
  NotificationsCard,
  PushAlertsCard,
} from "./history-controls-client";

type LocalizedSummary = {
  en: string;
  bn: string;
};

function summarizeAuditPayload(
  targetTable: string,
  oldData: unknown,
  newData: unknown
): LocalizedSummary {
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
    const targetNameRaw = typeof n.targetName === "string" ? n.targetName : null;
    const prevCount = o && typeof o.count === "number" ? o.count : 0;
    const nextCount = typeof n.count === "number" ? n.count : 0;

    const enMeal = mealType;
    const bnMeal =
      mealType === "lunch"
        ? "দুপুরের খাবার"
        : mealType === "dinner"
          ? "রাতের খাবার"
          : mealType;

    return {
      en: `${targetNameRaw ? `${targetNameRaw}'s ` : ""}${enMeal} (${date}): ${prevCount} → ${nextCount}`,
      bn: `${targetNameRaw ? `${targetNameRaw}-এর ` : ""}${bnMeal} (${toLocaleDigits(date, "bn")}): ${toLocaleDigits(prevCount, "bn")} → ${toLocaleDigits(nextCount, "bn")}`,
    };
  }

  const data = n ?? o;
  if (!data) return { en: targetTable, bn: targetTable };

  if (targetTable === "bazar_expenses") {
    const paidBy =
      typeof data.paidByName === "string" ? data.paidByName : "Member";
    const paisa =
      typeof data.amountPaisa === "number" ? data.amountPaisa : 0;
    const isPersonal = data.paidFrom === "personal";
    const date = typeof data.date === "string" ? data.date : "";

    return {
      en: `bazar (${date}): ${paidBy} · ${formatPaisa(paisa)} (${isPersonal ? "Own Pocket" : "Mess Fund"})`,
      bn: `বাজার (${toLocaleDigits(date, "bn")}): ${paidBy === "Member" ? "সদস্য" : paidBy} · ${formatMoney(paisa, "bn")} (${isPersonal ? "নিজ পকেট" : "মেস ফান্ড"})`,
    };
  }

  if (targetTable === "deposits") {
    const member =
      typeof data.memberName === "string" ? data.memberName : "Member";
    const paisa =
      typeof data.amountPaisa === "number" ? data.amountPaisa : 0;
    const date = typeof data.date === "string" ? data.date : "";

    return {
      en: `deposit (${date}): ${member} +${formatPaisa(paisa)}`,
      bn: `জমা (${toLocaleDigits(date, "bn")}): ${member === "Member" ? "সদস্য" : member} +${formatMoney(paisa, "bn")}`,
    };
  }

  if (targetTable === "bills") {
    const title = typeof data.title === "string" ? data.title : "Bill";
    const paisa =
      typeof data.totalAmountPaisa === "number" ? data.totalAmountPaisa : 0;
    const month = typeof data.month === "string" ? data.month : "";

    return {
      en: `bill (${month}): ${title} · ${formatPaisa(paisa)}`,
      bn: `বিল (${toLocaleDigits(month, "bn")}): ${title} · ${formatMoney(paisa, "bn")}`,
    };
  }

  if (targetTable === "bazar_schedule") {
    if (typeof data.dateA === "string" && typeof data.dateB === "string") {
      return {
        en: `swap: ${data.dateA} ↔ ${data.dateB}`,
        bn: `বদল: ${toLocaleDigits(data.dateA, "bn")} ↔ ${toLocaleDigits(data.dateB, "bn")}`,
      };
    }
    const date = typeof data.date === "string" ? data.date : "";
    const shopper =
      typeof data.assignedName === "string" ? data.assignedName : "Shopper";
    const status =
      data.status === "pending" ||
      data.status === "done" ||
      data.status === "swapped"
        ? data.status
        : null;

    return {
      en: `bazar duty (${date}): ${shopper}${status ? ` [${status}]` : ""}`,
      bn: `বাজারের পালা (${toLocaleDigits(date, "bn")}): ${shopper === "Shopper" ? "বাজারকারী" : shopper}${status ? ` [${formatBazarStatus(status, "bn")}]` : ""}`,
    };
  }

  if (targetTable === "shopping_list") {
    const item = typeof data.itemName === "string" ? data.itemName : "item";
    const hasBought = typeof data.isBought === "boolean";
    return {
      en: `shopping: ${item}${hasBought ? (data.isBought ? " [bought]" : " [open]") : ""}`,
      bn: `বাজার তালিকা: ${item}${hasBought ? (data.isBought ? " [কেনা হয়েছে]" : " [বাকি]") : ""}`,
    };
  }

  if (targetTable === "months") {
    const month = typeof data.month === "string" ? data.month : "";
    const hasArchived = typeof data.archivedShoppingCount === "number";
    const archivedCount = hasArchived
      ? Number(data.archivedShoppingCount)
      : 0;
    return {
      en: `closed ${month}${hasArchived ? ` (archived ${archivedCount} bought)` : ""}`,
      bn: `মাস বন্ধ ${toLocaleDigits(month, "bn")}${hasArchived ? ` (${toLocaleDigits(archivedCount, "bn")}টি কেনা আইটেম আর্কাইভ)` : ""}`,
    };
  }

  if (targetTable === "mess_members") {
    if (typeof data.newManager === "string") {
      return {
        en: `manager → ${data.newManager}`,
        bn: `ম্যানেজার → ${data.newManager}`,
      };
    }
    if (data.inviteReissued) {
      return {
        en: "re-issued invite",
        bn: "আমন্ত্রণ লিঙ্ক পুনরায় তৈরি",
      };
    }
    if (
      typeof data.name === "string" &&
      (data.invited === true || data.status === "pending")
    ) {
      return {
        en: `invited ${data.name}`,
        bn: `আমন্ত্রিত ${data.name}`,
      };
    }
    if (data.accountActivated || data.status === "active") {
      const name = typeof data.name === "string" ? ` (${data.name})` : "";
      return {
        en: `active member${name}`,
        bn: `সক্রিয় সদস্য${name}`,
      };
    }
    if (
      data.status === "pending" ||
      data.status === "active" ||
      data.status === "inactive"
    ) {
      return {
        en: `member → ${data.status}`,
        bn: `সদস্য → ${formatMemberStatus(data.status, "bn")}`,
      };
    }
    return { en: "members", bn: "সদস্যরা" };
  }

  if (targetTable === "messes") {
    if (typeof data.allowMemberMealToggle === "boolean") {
      return {
        en: `member meal switches → ${data.allowMemberMealToggle ? "ON" : "OFF"}`,
        bn: `সদস্যদের মিল সুইচ → ${data.allowMemberMealToggle ? "চালু" : "বন্ধ"}`,
      };
    }
    const messName =
      typeof data.messName === "string"
        ? data.messName
        : typeof data.name === "string"
          ? data.name
          : "mess";
    return {
      en: `created mess ${messName}`,
      bn: `নতুন মেস তৈরি: ${messName}`,
    };
  }

  return { en: targetTable, bn: targetTable };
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
    createdAtIso: log.createdAt.toISOString(),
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
      createdAtIso: alert.createdAt.toISOString(),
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
          eq(users.status, "active"),
          isNull(messMembers.inviteToken),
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
          <MemberMealSettingToggle
            messId={context.mess.id}
            allowMemberMealToggle={context.mess.allowMemberMealToggle}
          />

          <PushAlertsCard />

          <ManagerGovernancePanel
            messId={context.mess.id}
            currentMonth={today.slice(0, 7)}
            closedMonths={governance.closedMonths}
            candidates={governance.transferCandidates}
          />
        </>
      ) : null}

      {isManager || alerts.length > 0 ? (
        <NotificationsCard
          messId={context.mess.id}
          unreadCount={unreadCount}
          alerts={alerts}
        />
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
