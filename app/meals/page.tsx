import { Suspense } from "react";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { AppShell } from "@/components/app-shell";
import { db } from "@/db";
import { meals, messMembers, months, users } from "@/db/schema";
import { requireMessContext } from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { getUnreadNotificationCount } from "@/lib/queries";
import { getDhakaMonth, getDhakaToday, getMonthInfo } from "@/lib/time";
import {
  MealsSheetClient,
  type DayTotal,
  type SheetCell,
  type SheetMember,
} from "./meals-sheet-client";

async function fetchMealsSheetCore(messId: string, targetMonth: string) {
  "use cache";
  cacheLife("messData");
  cacheTag(messTags.meals(messId), messTags.members(messId));

  const monthInfo = getMonthInfo(targetMonth);

  const [memberRows, mealRows, monthRows] = await Promise.all([
    db
      .select({
        userId: users.id,
        name: users.name,
        role: messMembers.role,
        status: messMembers.status,
      })
      .from(messMembers)
      .innerJoin(users, eq(messMembers.userId, users.id))
      .where(eq(messMembers.messId, messId))
      .orderBy(asc(messMembers.createdAt)),
    db
      .select({
        userId: meals.userId,
        date: meals.date,
        lunchCount: meals.lunchCount,
        dinnerCount: meals.dinnerCount,
      })
      .from(meals)
      .where(
        and(
          eq(meals.messId, messId),
          gte(meals.date, monthInfo.startDate),
          lte(meals.date, monthInfo.endDate)
        )
      ),
    db
      .select({ status: months.status })
      .from(months)
      .where(and(eq(months.messId, messId), eq(months.month, monthInfo.month)))
      .limit(1),
  ]);

  const cellsByKey: Record<string, SheetCell> = {};
  const userIdsWithMeals = new Set<string>();
  const dayTotals: Record<string, DayTotal> = {};
  const memberTotals: Record<string, number> = {};

  for (const d of monthInfo.dates) {
    dayTotals[d] = { lunch: 0, dinner: 0 };
  }

  let grandTotal = 0;

  for (const row of mealRows) {
    cellsByKey[`${row.userId}:${row.date}`] = {
      lunchCount: row.lunchCount,
      dinnerCount: row.dinnerCount,
    };
    userIdsWithMeals.add(row.userId);

    const dayEntry = dayTotals[row.date];
    if (dayEntry) {
      dayEntry.lunch += row.lunchCount;
      dayEntry.dinner += row.dinnerCount;
    }

    const rowTotal = row.lunchCount + row.dinnerCount;
    memberTotals[row.userId] = (memberTotals[row.userId] ?? 0) + rowTotal;
    grandTotal += rowTotal;
  }

  const members: SheetMember[] = memberRows.filter(
    (m) => m.status === "active" || userIdsWithMeals.has(m.userId)
  );

  return {
    monthInfo,
    monthStatus: monthRows[0]?.status ?? ("open" as const),
    members,
    cellsByKey,
    dayTotals,
    memberTotals,
    grandTotal,
  };
}

async function MealsSheetContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ month?: string | string[] }>;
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

  const [sheet, unreadCount] = await Promise.all([
    fetchMealsSheetCore(context.mess.id, targetMonth),
    getUnreadNotificationCount(context.mess.id, context.user.id),
  ]);

  return (
    <AppShell context={context} today={today} unreadCount={unreadCount}>
      <MealsSheetClient
        messId={context.mess.id}
        currentUserId={context.user.id}
        role={context.membership.role}
        today={today}
        monthLabel={sheet.monthInfo.label}
        prevMonth={sheet.monthInfo.prevMonth}
        nextMonth={sheet.monthInfo.nextMonth}
        monthStatus={sheet.monthStatus}
        dates={sheet.monthInfo.dates}
        members={sheet.members}
        cellsByKey={sheet.cellsByKey}
        dayTotals={sheet.dayTotals}
        memberTotals={sheet.memberTotals}
        grandTotal={sheet.grandTotal}
      />
    </AppShell>
  );
}

export default function MealsPage({ searchParams }: PageProps<"/meals">) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#F3EEE3] px-4 py-6">
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="h-20 border border-[#D6CFC0] bg-[#FAF7F0]" />
            <div className="h-72 border border-[#D6CFC0] bg-[#FAF7F0]" />
          </div>
        </div>
      }
    >
      <MealsSheetContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
