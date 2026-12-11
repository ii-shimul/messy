import { timingSafeEqual } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { meals, messMembers, messes, months } from "@/db/schema";
import { messTags } from "@/lib/cache-tags";
import { getDhakaToday } from "@/lib/time";

function verifyCronSecret(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return false;
  }

  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return false;
  }

  const provided = authHeader.slice("Bearer ".length).trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

async function runDailyMealsCron() {
  const today = getDhakaToday();
  const currentMonth = today.slice(0, 7);
  const now = new Date();

  const allMesses = await db.select({ id: messes.id }).from(messes);
  if (allMesses.length > 0) {
    await db
      .insert(months)
      .values(
        allMesses.map((m) => ({
          messId: m.id,
          month: currentMonth,
          status: "open" as const,
        }))
      )
      .onConflictDoNothing({ target: [months.messId, months.month] });
  }

  const activeRows = await db
    .select({
      messId: messMembers.messId,
      userId: messMembers.userId,
      lunch: messMembers.lunch,
      dinner: messMembers.dinner,
    })
    .from(messMembers)
    .innerJoin(
      months,
      and(
        eq(months.messId, messMembers.messId),
        eq(months.month, currentMonth),
        eq(months.status, "open")
      )
    )
    .where(ne(messMembers.status, "inactive"));

  if (activeRows.length === 0) {
    return {
      ok: true,
      date: today,
      month: currentMonth,
      activeMembers: 0,
      inserted: 0,
    };
  }

  const inserted = await db
    .insert(meals)
    .values(
      activeRows.map((row) => ({
        messId: row.messId,
        userId: row.userId,
        date: today,
        lunchCount: row.lunch ? 1 : 0,
        dinnerCount: row.dinner ? 1 : 0,
        lunchUpdatedAt: now,
        dinnerUpdatedAt: now,
      }))
    )
    .onConflictDoNothing({
      target: [meals.messId, meals.userId, meals.date],
    })
    .returning({ id: meals.id, messId: meals.messId });

  if (inserted.length > 0) {
    const affectedMessIds = new Set(inserted.map((row) => row.messId));
    for (const messId of affectedMessIds) {
      revalidateTag(messTags.meals(messId), { expire: 0 });
    }
  }

  return {
    ok: true,
    date: today,
    month: currentMonth,
    activeMembers: activeRows.length,
    inserted: inserted.length,
  };
}

export async function GET(request: Request) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await runDailyMealsCron();
  return NextResponse.json(result);
}

export async function POST(request: Request) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await runDailyMealsCron();
  return NextResponse.json(result);
}
