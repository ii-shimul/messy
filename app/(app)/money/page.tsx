import { Suspense } from "react";
import { and, desc, eq, gte, inArray, lte } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { billShares, bills, deposits, users } from "@/db/schema";
import { requireMessContext } from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { getCachedDhakaToday } from "@/lib/queries";
import { fetchMonthlyMoneySummary } from "@/lib/settlement";
import { formatDhakaDateShort, getMonthInfo } from "@/lib/time";
import { MoneyClient, type MoneyTab } from "./money-client";

async function fetchMoneyPageDetails(messId: string, targetMonth: string) {
  "use cache";
  cacheLife("messData");
  cacheTag(messTags.money(messId), messTags.members(messId));

  const monthInfo = getMonthInfo(targetMonth);

  const [depositRows, billRows] = await Promise.all([
    db
      .select({
        id: deposits.id,
        userId: deposits.userId,
        memberName: users.name,
        amount: deposits.amount,
        date: deposits.date,
        note: deposits.note,
        createdBy: deposits.createdBy,
      })
      .from(deposits)
      .innerJoin(users, eq(deposits.userId, users.id))
      .where(
        and(
          eq(deposits.messId, messId),
          gte(deposits.date, monthInfo.startDate),
          lte(deposits.date, monthInfo.endDate)
        )
      )
      .orderBy(desc(deposits.date), desc(deposits.createdAt)),
    db
      .select({
        id: bills.id,
        title: bills.title,
        totalAmount: bills.totalAmount,
        addedBy: bills.addedBy,
        addedByName: users.name,
      })
      .from(bills)
      .innerJoin(users, eq(bills.addedBy, users.id))
      .where(and(eq(bills.messId, messId), eq(bills.month, monthInfo.month)))
      .orderBy(desc(bills.createdAt)),
  ]);

  const billIds = billRows.map((b) => b.id);
  const shareRows =
    billIds.length > 0
      ? await db
          .select({
            billId: billShares.billId,
            userId: billShares.userId,
            memberName: users.name,
            shareAmount: billShares.shareAmount,
          })
          .from(billShares)
          .innerJoin(users, eq(billShares.userId, users.id))
          .where(inArray(billShares.billId, billIds))
      : [];

  const sharesByBill = new Map<
    string,
    Array<{ userId: string; memberName: string; shareAmount: number }>
  >();
  for (const s of shareRows) {
    const list = sharesByBill.get(s.billId) ?? [];
    list.push({
      userId: s.userId,
      memberName: s.memberName,
      shareAmount: s.shareAmount,
    });
    sharesByBill.set(s.billId, list);
  }

  return {
    depositList: depositRows.map((d) => ({
      ...d,
      dateShort: formatDhakaDateShort(d.date),
    })),
    billList: billRows.map((b) => ({
      ...b,
      shares: sharesByBill.get(b.id) ?? [],
    })),
  };
}

function normalizeTab(raw?: string | string[]): MoneyTab {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === "deposits" || val === "bills") return val;
  return "settlement";
}

async function MoneyContent({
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
  const initialTab = normalizeTab(resolvedParams.tab);

  const [summary, details] = await Promise.all([
    fetchMonthlyMoneySummary(context.mess.id, targetMonth),
    fetchMoneyPageDetails(context.mess.id, targetMonth),
  ]);

  const activeMembers = summary.members
    .filter((m) => m.status !== "inactive")
    .map((m) => ({ userId: m.userId, name: m.name }));

  const defaultDate =
    summary.monthInfo.month === today.slice(0, 7)
      ? today
      : summary.monthInfo.startDate;

  return (
    <MoneyClient
      messId={context.mess.id}
      currentUserId={context.user.id}
      role={context.membership.role}
      defaultDate={defaultDate}
      initialTab={initialTab}
      month={summary.monthInfo.month}
      monthLabel={summary.monthInfo.label}
      prevMonth={summary.monthInfo.prevMonth}
      nextMonth={summary.monthInfo.nextMonth}
      monthStatus={summary.monthStatus}
      activeMembers={activeMembers}
      settlement={summary.settlement}
      depositList={details.depositList}
      billList={details.billList}
    />
  );
}

export default function MoneyPage({ searchParams }: PageProps<"/money">) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-16 border border-[#D6CFC0] bg-[#FAF7F0]" />
          <div className="h-24 bg-[#1A1A1A]/10" />
          <div className="h-64 border border-[#D6CFC0] bg-[#FAF7F0]" />
        </div>
      }
    >
      <MoneyContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
