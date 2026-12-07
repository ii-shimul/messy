import { Suspense } from "react";
import { and, desc, eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { AppShell } from "@/components/app-shell";
import { db } from "@/db";
import { bazarSchedule, meals, notifications, users } from "@/db/schema";
import { requireMessContext } from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { fetchMonthlyMoneySummary } from "@/lib/settlement";
import { formatDhakaDateShort, getDhakaToday } from "@/lib/time";
import { DashboardClient } from "./dashboard-client";

async function fetchDashboardData(
  messId: string,
  userId: string,
  today: string
) {
  "use cache";
  cacheLife("messData");
  cacheTag(
    messTags.meals(messId),
    messTags.bazar(messId),
    messTags.money(messId),
    messTags.alerts(messId, userId),
    messTags.messAlerts(messId)
  );

  const currentMonth = today.slice(0, 7);

  const [mealSummaryRows, shopperRows, alertRows, moneySummary] =
    await Promise.all([
      db
        .select({
          cookLunchTotal: sql<number>`coalesce(sum(${meals.lunchCount}), 0)::int`,
          cookDinnerTotal: sql<number>`coalesce(sum(${meals.dinnerCount}), 0)::int`,
          myLunchCount: sql<number>`coalesce(sum(case when ${meals.userId} = ${userId} then ${meals.lunchCount} else 0 end), 0)::int`,
          myDinnerCount: sql<number>`coalesce(sum(case when ${meals.userId} = ${userId} then ${meals.dinnerCount} else 0 end), 0)::int`,
        })
        .from(meals)
        .where(and(eq(meals.messId, messId), eq(meals.date, today))),
      db
        .select({ name: users.name })
        .from(bazarSchedule)
        .innerJoin(users, eq(bazarSchedule.assignedUserId, users.id))
        .where(
          and(eq(bazarSchedule.messId, messId), eq(bazarSchedule.date, today))
        )
        .limit(1),
      db
        .select({
          id: notifications.id,
          message: notifications.message,
          createdAt: notifications.createdAt,
          totalUnread: sql<number>`count(*) over()::int`,
        })
        .from(notifications)
        .where(
          and(
            eq(notifications.messId, messId),
            eq(notifications.recipientUserId, userId),
            eq(notifications.isRead, false)
          )
        )
        .orderBy(desc(notifications.createdAt))
        .limit(3),
      fetchMonthlyMoneySummary(messId, currentMonth),
    ]);

  const mealSummary = mealSummaryRows[0];
  const mySettlement = moneySummary.settlement.rows.find(
    (row) => row.userId === userId
  );

  return {
    monthStatus: moneySummary.monthStatus,
    cookLunchTotal: Number(mealSummary?.cookLunchTotal ?? 0),
    cookDinnerTotal: Number(mealSummary?.cookDinnerTotal ?? 0),
    todayShopperName: shopperRows[0]?.name ?? null,
    myLunchCount: Number(mealSummary?.myLunchCount ?? 0),
    myDinnerCount: Number(mealSummary?.myDinnerCount ?? 0),
    unreadCount: Number(alertRows[0]?.totalUnread ?? 0),
    recentAlerts: alertRows.map((a) => ({
      id: a.id,
      message: a.message,
      createdAtLabel: a.createdAt.toLocaleTimeString("en-US", {
        timeZone: "Asia/Dhaka",
        hour: "numeric",
        minute: "2-digit",
      }),
    })),
    cashInHandPaisa: moneySummary.settlement.cashInHandPaisa,
    mealRatePaisa: moneySummary.settlement.mealRatePaisa,
    myMealBalancePaisa: mySettlement?.mealBalancePaisa ?? 0,
    myNetPayablePaisa: mySettlement?.netPayablePaisa ?? 0,
  };
}

async function DashboardContent() {
  const context = await requireMessContext();
  const today = getDhakaToday();
  const data = await fetchDashboardData(
    context.mess.id,
    context.user.id,
    today
  );

  return (
    <AppShell
      context={context}
      today={today}
      unreadCount={data.unreadCount}
    >
      <DashboardClient
        messId={context.mess.id}
        userId={context.user.id}
        role={context.membership.role}
        today={today}
        todayShort={formatDhakaDateShort(today)}
        monthStatus={data.monthStatus}
        cookLunchTotal={data.cookLunchTotal}
        cookDinnerTotal={data.cookDinnerTotal}
        todayShopperName={data.todayShopperName}
        lunchSwitch={context.membership.lunch}
        dinnerSwitch={context.membership.dinner}
        myLunchCount={data.myLunchCount}
        myDinnerCount={data.myDinnerCount}
        unreadCount={data.unreadCount}
        recentAlerts={data.recentAlerts}
        cashInHandPaisa={data.cashInHandPaisa}
        mealRatePaisa={data.mealRatePaisa}
        myMealBalancePaisa={data.myMealBalancePaisa}
        myNetPayablePaisa={data.myNetPayablePaisa}
      />
    </AppShell>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#F3EEE3] px-4 py-6">
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="h-20 border border-[#D6CFC0] bg-[#FAF7F0]" />
            <div className="h-24 bg-[#1A1A1A]/10" />
            <div className="h-44 border border-[#D6CFC0] bg-[#FAF7F0]" />
          </div>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
