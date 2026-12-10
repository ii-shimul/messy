import "server-only";
import { and, count, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { months, notifications } from "@/db/schema";
import { messTags } from "./cache-tags";
import { getDhakaToday } from "./time";

export async function getCachedDhakaToday(): Promise<string> {
  "use cache";
  cacheLife("messData");
  return getDhakaToday();
}

export async function getUnreadNotificationCount(
  messId: string,
  userId: string
): Promise<number> {
  "use cache";
  cacheLife("messData");
  cacheTag(messTags.alerts(messId, userId), messTags.messAlerts(messId));

  const [row] = await db
    .select({ value: count() })
    .from(notifications)
    .where(
      and(
        eq(notifications.messId, messId),
        eq(notifications.recipientUserId, userId),
        eq(notifications.isRead, false)
      )
    );
  return Number(row?.value ?? 0);
}

export async function getMonthStatus(
  messId: string,
  monthStr: string
): Promise<"open" | "closed"> {
  "use cache";
  cacheLife("messData");
  cacheTag(messTags.meals(messId));

  const [row] = await db
    .select({ status: months.status })
    .from(months)
    .where(and(eq(months.messId, messId), eq(months.month, monthStr)))
    .limit(1);
  return row?.status ?? "open";
}
