import { Suspense } from "react";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { meals, messMembers, months, users } from "@/db/schema";
import { requireMessContext } from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { getCachedDhakaToday } from "@/lib/queries";
import { getMonthInfo } from "@/lib/time";
import {
  MealsSheetClient,
  type DayTotal,
  type MealsTab,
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
    (m) => m.status !== "inactive" || userIdsWithMeals.has(m.userId)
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

function normalizeTab(
  raw: string | string[] | undefined,
  isManager: boolean
): MealsTab {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (isManager) {
    return val === "sheet" ? "sheet" : "log";
  }
  return "sheet";
}

async function MealsSheetContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{
    month?: string | string[];
    tab?: string | string[];
  }>;
}) {
  const [context, resolvedParams, today] = await Promise.all([
    requireMessContext(),
    searchParamsPromise,
    getCachedDhakaToday(),
  ]);
  const rawMonth = Array.isArray(resolvedParams.month)
    ? resolvedParams.month[0]
    : resolvedParams.month;

  const targetMonth = rawMonth ?? today.slice(0, 7);
  const initialTab = normalizeTab(
    resolvedParams.tab,
    context.membership.role === "manager"
  );
  const sheet = await fetchMealsSheetCore(context.mess.id, targetMonth);

  return (
    <MealsSheetClient
      messId={context.mess.id}
      currentUserId={context.user.id}
      role={context.membership.role}
      allowMemberMealToggle={context.mess.allowMemberMealToggle}
      initialTab={initialTab}
      today={today}
      month={sheet.monthInfo.month}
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
  );
}

export default function MealsPage({ searchParams }: PageProps<"/meals">) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-20 border border-[#D6CFC0] bg-[#FAF7F0]" />
          <div className="h-72 border border-[#D6CFC0] bg-[#FAF7F0]" />
        </div>
      }
    >
      <MealsSheetContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
