"use server";

import bcrypt from "bcryptjs";
import { and, eq, isNull } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { recordAuditLog } from "@/db/audit";
import { months, shoppingList, users } from "@/db/schema";
import { requireActionMessManager } from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { getMonthInfo, isValidMonthString } from "@/lib/time";

export type MonthActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
} | null;

const CloseMonthSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  month: z.string().refine(isValidMonthString, "Invalid month (YYYY-MM)."),
  password: z.string().min(1, "Enter your password to close this month."),
  reason: z.string().trim().max(200, "Note is too long.").optional(),
});

export async function closeMonthAction(
  _prevState: MonthActionState,
  formData: FormData
): Promise<MonthActionState> {
  const parsed = CloseMonthSchema.safeParse({
    messId: formData.get("messId"),
    month: formData.get("month"),
    password: formData.get("password"),
    reason:
      typeof formData.get("reason") === "string"
        ? formData.get("reason")
        : undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { user } = await requireActionMessManager(parsed.data.messId);

  const [userRow] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  if (!userRow?.passwordHash) {
    return { error: "Account password is not set." };
  }

  const passwordValid = await bcrypt.compare(
    parsed.data.password,
    userRow.passwordHash
  );
  if (!passwordValid) {
    return { error: "Incorrect password." };
  }

  const nextMonth = getMonthInfo(parsed.data.month).nextMonth;
  const cleanReason = parsed.data.reason?.trim() || null;
  const now = new Date();

  const txResult = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: months.id, status: months.status })
      .from(months)
      .where(
        and(
          eq(months.messId, parsed.data.messId),
          eq(months.month, parsed.data.month)
        )
      )
      .limit(1);

    if (existing?.status === "closed") {
      return { error: "This month is already closed." as const };
    }

    const [closedRow] = await tx
      .insert(months)
      .values({
        messId: parsed.data.messId,
        month: parsed.data.month,
        status: "closed",
        closedBy: user.id,
        closedAt: now,
      })
      .onConflictDoUpdate({
        target: [months.messId, months.month],
        set: {
          status: "closed",
          closedBy: user.id,
          closedAt: now,
        },
      })
      .returning({ id: months.id });

    await tx
      .insert(months)
      .values({
        messId: parsed.data.messId,
        month: nextMonth,
        status: "open",
      })
      .onConflictDoNothing({ target: [months.messId, months.month] });

    const archivedItems = await tx
      .update(shoppingList)
      .set({ archivedAt: now })
      .where(
        and(
          eq(shoppingList.messId, parsed.data.messId),
          eq(shoppingList.isBought, true),
          isNull(shoppingList.archivedAt)
        )
      )
      .returning({ id: shoppingList.id });

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: user.id,
      action: "UPDATE",
      targetTable: "months",
      targetId: closedRow.id,
      oldData: {
        month: parsed.data.month,
        status: "open",
      },
      newData: {
        month: parsed.data.month,
        status: "closed",
        nextMonth,
        archivedShoppingCount: archivedItems.length,
      },
      reason: cleanReason ?? "Closed month",
    });

    return { ok: true as const, archivedCount: archivedItems.length };
  });

  if ("error" in txResult) {
    return { error: txResult.error };
  }

  updateTag(messTags.meals(parsed.data.messId));
  updateTag(messTags.bazar(parsed.data.messId));
  updateTag(messTags.money(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));

  return {
    ok: true,
    message: `Closed ${parsed.data.month}. Archived ${txResult.archivedCount} bought item(s). ${nextMonth} is open at 0.`,
  };
}
