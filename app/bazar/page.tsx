import { Suspense } from "react";
import { and, asc, desc, eq, gte, isNull, lte } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { AppShell } from "@/components/app-shell";
import { db } from "@/db";
import {
  bazarExpenses,
  bazarSchedule,
  messMembers,
  months,
  shoppingList,
  users,
} from "@/db/schema";
import { requireMessContext } from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { getUnreadNotificationCount } from "@/lib/queries";
import { formatDhakaDateShort, getDhakaMonth, getDhakaToday, getMonthInfo } from "@/lib/time";
import { BazarClient, type BazarTab } from "./bazar-client";

async function fetchBazarData(messId: string, targetMonth: string) {
  "use cache";
  cacheLife("messData");
  cacheTag(messTags.bazar(messId), messTags.members(messId));

  const monthInfo = getMonthInfo(targetMonth);

  const [memberRows, shoppingRows, scheduleRows, expenseRows, monthRows] =
    await Promise.all([
      db
        .select({
          userId: users.id,
          name: users.name,
          status: messMembers.status,
        })
        .from(messMembers)
        .innerJoin(users, eq(messMembers.userId, users.id))
        .where(
          and(
            eq(messMembers.messId, messId),
            eq(messMembers.status, "active")
          )
        )
        .orderBy(asc(messMembers.createdAt)),
      db
        .select({
          id: shoppingList.id,
          itemName: shoppingList.itemName,
          quantity: shoppingList.quantity,
          isBought: shoppingList.isBought,
          addedByName: users.name,
        })
        .from(shoppingList)
        .innerJoin(users, eq(shoppingList.addedBy, users.id))
        .where(
          and(
            eq(shoppingList.messId, messId),
            isNull(shoppingList.archivedAt)
          )
        )
        .orderBy(asc(shoppingList.isBought), desc(shoppingList.createdAt)),
      db
        .select({
          id: bazarSchedule.id,
          date: bazarSchedule.date,
          assignedUserId: bazarSchedule.assignedUserId,
          assignedName: users.name,
          status: bazarSchedule.status,
        })
        .from(bazarSchedule)
        .innerJoin(users, eq(bazarSchedule.assignedUserId, users.id))
        .where(
          and(
            eq(bazarSchedule.messId, messId),
            gte(bazarSchedule.date, monthInfo.startDate),
            lte(bazarSchedule.date, monthInfo.endDate)
          )
        )
        .orderBy(asc(bazarSchedule.date)),
      db
        .select({
          id: bazarExpenses.id,
          date: bazarExpenses.date,
          amount: bazarExpenses.amount,
          paidFrom: bazarExpenses.paidFrom,
          paidByUserId: bazarExpenses.paidByUserId,
          paidByName: users.name,
          notes: bazarExpenses.notes,
        })
        .from(bazarExpenses)
        .innerJoin(users, eq(bazarExpenses.paidByUserId, users.id))
        .where(
          and(
            eq(bazarExpenses.messId, messId),
            gte(bazarExpenses.date, monthInfo.startDate),
            lte(bazarExpenses.date, monthInfo.endDate)
          )
        )
        .orderBy(desc(bazarExpenses.date), desc(bazarExpenses.createdAt)),
      db
        .select({ status: months.status })
        .from(months)
        .where(
          and(eq(months.messId, messId), eq(months.month, monthInfo.month))
        )
        .limit(1),
    ]);

  let totalBazarPaisa = 0;
  let messFundPaisa = 0;
  let personalPaisa = 0;

  for (const exp of expenseRows) {
    totalBazarPaisa += exp.amount;
    if (exp.paidFrom === "mess_fund") {
      messFundPaisa += exp.amount;
    } else {
      personalPaisa += exp.amount;
    }
  }

  return {
    monthInfo,
    monthStatus: monthRows[0]?.status ?? ("open" as const),
    activeMembers: memberRows.map((m) => ({ userId: m.userId, name: m.name })),
    shoppingItems: shoppingRows,
    scheduleRows: scheduleRows.map((s) => ({
      ...s,
      dateShort: formatDhakaDateShort(s.date),
    })),
    expenses: expenseRows.map((e) => ({
      ...e,
      dateShort: formatDhakaDateShort(e.date),
    })),
    totalBazarPaisa,
    messFundPaisa,
    personalPaisa,
  };
}

function normalizeTab(raw?: string | string[]): BazarTab {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === "schedule" || val === "expenses") return val;
  return "shopping";
}

async function BazarContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{
    month?: string | string[];
    tab?: string | string[];
  }>;
}) {
  const [context, resolvedParams] = await Promise.all([
    requireMessContext(),
    searchParamsPromise,
  ]);
  const rawMonth = Array.isArray(resolvedParams.month)
    ? resolvedParams.month[0]
    : resolvedParams.month;

  const today = getDhakaToday();
  const targetMonth = rawMonth ?? getDhakaMonth();
  const initialTab = normalizeTab(resolvedParams.tab);

  const [data, unreadCount] = await Promise.all([
    fetchBazarData(context.mess.id, targetMonth),
    getUnreadNotificationCount(context.mess.id, context.user.id),
  ]);

  const defaultDate =
    data.monthInfo.month === today.slice(0, 7)
      ? today
      : data.monthInfo.startDate;

  return (
    <AppShell context={context} today={today} unreadCount={unreadCount}>
      <BazarClient
        messId={context.mess.id}
        currentUserId={context.user.id}
        role={context.membership.role}
        today={today}
        defaultDate={defaultDate}
        initialTab={initialTab}
        month={data.monthInfo.month}
        monthLabel={data.monthInfo.label}
        prevMonth={data.monthInfo.prevMonth}
        nextMonth={data.monthInfo.nextMonth}
        monthStatus={data.monthStatus}
        activeMembers={data.activeMembers}
        shoppingItems={data.shoppingItems}
        scheduleRows={data.scheduleRows}
        expenses={data.expenses}
        totalBazarPaisa={data.totalBazarPaisa}
        messFundPaisa={data.messFundPaisa}
        personalPaisa={data.personalPaisa}
      />
    </AppShell>
  );
}

export default function BazarPage({ searchParams }: PageProps<"/bazar">) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#F3EEE3] px-4 py-6">
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="h-20 border border-[#D6CFC0] bg-[#FAF7F0]" />
            <div className="h-24 bg-[#1A1A1A]/10" />
            <div className="h-64 border border-[#D6CFC0] bg-[#FAF7F0]" />
          </div>
        </div>
      }
    >
      <BazarContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
