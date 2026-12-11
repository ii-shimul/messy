import { and, asc, eq, gte, lte, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import {
  bazarExpenses,
  billShares,
  bills,
  deposits,
  meals,
  messMembers,
  months,
  users,
  type MemberStatus,
  type UserRole,
} from "@/db/schema";
import { messTags } from "@/lib/cache-tags";
import { getMonthInfo, type MonthInfo } from "@/lib/time";

export type SettlementMemberInput = {
  userId: string;
  name: string;
  role: UserRole;
  status: MemberStatus;
};

export type SettlementBazarExpenseInput = {
  paidByUserId: string;
  paidFrom: "mess_fund" | "personal";
  amount: number;
};

export type SettlementInput = {
  members: SettlementMemberInput[];
  mealTotalsByUser: Record<string, number>;
  cashDepositsByUser: Record<string, number>;
  bazarExpenses: SettlementBazarExpenseInput[];
  billSharesByUser: Record<string, number>;
};

export type MemberSettlementRow = {
  userId: string;
  name: string;
  role: UserRole;
  status: MemberStatus;
  totalMeals: number;
  mealCostPaisa: number;
  cashDepositPaisa: number;
  personalBazarPaisa: number;
  totalDepositPaisa: number;
  mealBalancePaisa: number;
  billsSharePaisa: number;
  netPayablePaisa: number;
};

export type MonthlySettlementSummary = {
  totalMessMeals: number;
  totalBazarPaisa: number;
  messFundBazarPaisa: number;
  personalBazarPaisa: number;
  totalCashDepositsPaisa: number;
  cashInHandPaisa: number;
  mealRatePaisa: number;
  totalMealCostPaisa: number;
  totalDepositsAllPaisa: number;
  totalBillsPaisa: number;
  totalNetPayablePaisa: number;
  rows: MemberSettlementRow[];
};

/**
 * Pure integer-paisa monthly settlement computation for a mess.
 */
export function computeMonthlySettlement(
  input: SettlementInput
): MonthlySettlementSummary {
  let totalBazarPaisa = 0;
  let messFundBazarPaisa = 0;
  let personalBazarPaisa = 0;
  const personalBazarByUser: Record<string, number> = {};

  for (const exp of input.bazarExpenses) {
    totalBazarPaisa += exp.amount;
    if (exp.paidFrom === "mess_fund") {
      messFundBazarPaisa += exp.amount;
    } else {
      personalBazarPaisa += exp.amount;
      personalBazarByUser[exp.paidByUserId] =
        (personalBazarByUser[exp.paidByUserId] ?? 0) + exp.amount;
    }
  }

  let totalCashDepositsPaisa = 0;
  for (const val of Object.values(input.cashDepositsByUser)) {
    totalCashDepositsPaisa += val;
  }

  let totalMessMeals = 0;
  for (const val of Object.values(input.mealTotalsByUser)) {
    totalMessMeals += val;
  }

  let totalBillsAllPaisa = 0;
  for (const val of Object.values(input.billSharesByUser)) {
    totalBillsAllPaisa += val;
  }

  const cashInHandPaisa =
    totalCashDepositsPaisa - messFundBazarPaisa - totalBillsAllPaisa;
  const mealRatePaisa =
    totalMessMeals > 0 ? Math.round(totalBazarPaisa / totalMessMeals) : 0;

  const rows: MemberSettlementRow[] = [];
  let totalMealCostPaisa = 0;
  let totalDepositsAllPaisa = 0;
  let totalBillsPaisa = 0;
  let totalNetPayablePaisa = 0;

  for (const member of input.members) {
    const memberMeals = input.mealTotalsByUser[member.userId] ?? 0;
    const cashDepositPaisa = input.cashDepositsByUser[member.userId] ?? 0;
    const personalBazar = personalBazarByUser[member.userId] ?? 0;
    const billsSharePaisa = input.billSharesByUser[member.userId] ?? 0;

    const hasActivity =
      member.status !== "inactive" ||
      memberMeals > 0 ||
      cashDepositPaisa > 0 ||
      personalBazar > 0 ||
      billsSharePaisa > 0;

    if (!hasActivity) {
      continue;
    }

    const mealCostPaisa =
      totalMessMeals > 0
        ? Math.round((memberMeals * totalBazarPaisa) / totalMessMeals)
        : 0;
    const totalDepositPaisa = cashDepositPaisa + personalBazar;
    const mealBalancePaisa = totalDepositPaisa - mealCostPaisa;
    const netPayablePaisa = billsSharePaisa - mealBalancePaisa;

    totalMealCostPaisa += mealCostPaisa;
    totalDepositsAllPaisa += totalDepositPaisa;
    totalBillsPaisa += billsSharePaisa;
    totalNetPayablePaisa += netPayablePaisa;

    rows.push({
      userId: member.userId,
      name: member.name,
      role: member.role,
      status: member.status,
      totalMeals: memberMeals,
      mealCostPaisa,
      cashDepositPaisa,
      personalBazarPaisa: personalBazar,
      totalDepositPaisa,
      mealBalancePaisa,
      billsSharePaisa,
      netPayablePaisa,
    });
  }

  return {
    totalMessMeals,
    totalBazarPaisa,
    messFundBazarPaisa,
    personalBazarPaisa,
    totalCashDepositsPaisa,
    cashInHandPaisa,
    mealRatePaisa,
    totalMealCostPaisa,
    totalDepositsAllPaisa,
    totalBillsPaisa,
    totalNetPayablePaisa,
    rows,
  };
}

export type CachedMonthlyMoneySummary = {
  monthInfo: MonthInfo;
  monthStatus: "open" | "closed";
  members: SettlementMemberInput[];
  settlement: MonthlySettlementSummary;
};

/**
 * Cached server-side monthly settlement calculation scoped by `(messId, month)`.
 */
export async function fetchMonthlyMoneySummary(
  messId: string,
  targetMonth: string
): Promise<CachedMonthlyMoneySummary> {
  "use cache";
  cacheLife("messData");
  cacheTag(
    messTags.money(messId),
    messTags.bazar(messId),
    messTags.meals(messId),
    messTags.members(messId)
  );

  const monthInfo = getMonthInfo(targetMonth);

  const [
    memberRows,
    mealTotalsRows,
    depositTotalsRows,
    expenseRows,
    billShareRows,
    monthRows,
  ] = await Promise.all([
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
        totalMeals: sql<number>`coalesce(sum(${meals.lunchCount} + ${meals.dinnerCount}), 0)::int`,
      })
      .from(meals)
      .where(
        and(
          eq(meals.messId, messId),
          gte(meals.date, monthInfo.startDate),
          lte(meals.date, monthInfo.endDate)
        )
      )
      .groupBy(meals.userId),
    db
      .select({
        userId: deposits.userId,
        totalAmount: sql<number>`coalesce(sum(${deposits.amount}), 0)::int`,
      })
      .from(deposits)
      .where(
        and(
          eq(deposits.messId, messId),
          gte(deposits.date, monthInfo.startDate),
          lte(deposits.date, monthInfo.endDate)
        )
      )
      .groupBy(deposits.userId),
    db
      .select({
        paidByUserId: bazarExpenses.paidByUserId,
        paidFrom: bazarExpenses.paidFrom,
        amount: bazarExpenses.amount,
      })
      .from(bazarExpenses)
      .where(
        and(
          eq(bazarExpenses.messId, messId),
          gte(bazarExpenses.date, monthInfo.startDate),
          lte(bazarExpenses.date, monthInfo.endDate)
        )
      ),
    db
      .select({
        userId: billShares.userId,
        totalShare: sql<number>`coalesce(sum(${billShares.shareAmount}), 0)::int`,
      })
      .from(billShares)
      .innerJoin(bills, eq(billShares.billId, bills.id))
      .where(and(eq(bills.messId, messId), eq(bills.month, monthInfo.month)))
      .groupBy(billShares.userId),
    db
      .select({ status: months.status })
      .from(months)
      .where(
        and(eq(months.messId, messId), eq(months.month, monthInfo.month))
      )
      .limit(1),
  ]);

  const mealTotalsByUser: Record<string, number> = {};
  for (const row of mealTotalsRows) {
    mealTotalsByUser[row.userId] = Number(row.totalMeals);
  }

  const cashDepositsByUser: Record<string, number> = {};
  for (const row of depositTotalsRows) {
    cashDepositsByUser[row.userId] = Number(row.totalAmount);
  }

  const billSharesByUser: Record<string, number> = {};
  for (const row of billShareRows) {
    billSharesByUser[row.userId] = Number(row.totalShare);
  }

  const settlement = computeMonthlySettlement({
    members: memberRows,
    mealTotalsByUser,
    cashDepositsByUser,
    bazarExpenses: expenseRows,
    billSharesByUser,
  });

  return {
    monthInfo,
    monthStatus: monthRows[0]?.status ?? "open",
    members: memberRows,
    settlement,
  };
}
