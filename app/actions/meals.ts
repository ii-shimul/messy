"use server";

import { and, eq, ne } from "drizzle-orm";
import { updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { db, type DbClient } from "@/db";
import { recordAuditLog } from "@/db/audit";
import {
  meals,
  messMembers,
  messes,
  months,
  notifications,
  users,
} from "@/db/schema";
import {
  requireActionMessManager,
  requireActionMessMember,
} from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { sendPushToUsers } from "@/lib/push";
import {
  formatDhakaDateShort,
  getDhakaToday,
  isPastDhakaDate,
  isValidDateString,
} from "@/lib/time";

type TxClient = Parameters<Parameters<DbClient["transaction"]>[0]>[0];

export type MealActionState = {
  ok?: boolean;
  error?: string;
} | null;

const ToggleSwitchSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  mealType: z.enum(["lunch", "dinner"]),
  nextValue: z.enum(["true", "false"]),
});

const ManagerToggleMealSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  targetUserId: z.string().uuid("Invalid member ID."),
  date: z.string().refine(isValidDateString, "Invalid date."),
  mealType: z.enum(["lunch", "dinner"]),
  nextValue: z.enum(["true", "false"]),
});

const UpsertMealSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  targetUserId: z.string().uuid("Invalid member ID."),
  date: z.string().refine(isValidDateString, "Invalid date."),
  mealType: z.enum(["lunch", "dinner"]),
  count: z.coerce
    .number()
    .int("Meal count must be a whole number.")
    .min(0, "Meal count cannot be negative.")
    .max(20, "Maximum 20 meals per slot."),
  reason: z
    .string()
    .trim()
    .min(2, "Please add a short reason (at least 2 characters).")
    .max(200, "Reason is too long."),
});

const MarkReadSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
});

async function ensureOpenMonth(
  tx: TxClient,
  messId: string,
  monthStr: string
): Promise<boolean> {
  const [existing] = await tx
    .select({ status: months.status })
    .from(months)
    .where(and(eq(months.messId, messId), eq(months.month, monthStr)))
    .limit(1);

  if (existing) {
    return existing.status === "open";
  }

  await tx
    .insert(months)
    .values({ messId, month: monthStr, status: "open" })
    .onConflictDoNothing({ target: [months.messId, months.month] });

  return true;
}

async function notifyMessManagers(
  tx: TxClient,
  messId: string,
  actorUserId: string,
  message: string
): Promise<string[]> {
  const managers = await tx
    .select({ userId: messMembers.userId })
    .from(messMembers)
    .where(
      and(
        eq(messMembers.messId, messId),
        eq(messMembers.role, "manager"),
        eq(messMembers.status, "active")
      )
    );

  if (managers.length === 0) {
    return [];
  }

  await tx.insert(notifications).values(
    managers.map((m) => ({
      messId,
      recipientUserId: m.userId,
      actorUserId,
      type: "meal_edit",
      message,
    }))
  );

  return managers.map((m) => m.userId);
}

export async function toggleDailySwitchAction(
  formData: FormData
): Promise<void> {
  const parsed = ToggleSwitchSchema.safeParse({
    messId: formData.get("messId"),
    mealType: formData.get("mealType"),
    nextValue: formData.get("nextValue"),
  });
  if (!parsed.success) {
    throw new Error("Invalid switch request");
  }

  const { user, membership } = await requireActionMessMember(
    parsed.data.messId
  );
  const nextBool = parsed.data.nextValue === "true";
  const today = getDhakaToday();
  const currentMonth = today.slice(0, 7);
  const now = new Date();

  const txResult = await db.transaction(async (tx) => {
    if (membership.role !== "manager") {
      const [messRow] = await tx
        .select({ allowMemberMealToggle: messes.allowMemberMealToggle })
        .from(messes)
        .where(eq(messes.id, parsed.data.messId))
        .limit(1);
      if (!messRow?.allowMemberMealToggle) {
        throw new Error("Daily meal switches are managed by the mess manager.");
      }
    }

    const isOpen = await ensureOpenMonth(tx, parsed.data.messId, currentMonth);
    if (!isOpen) {
      throw new Error("This month is closed.");
    }

    if (parsed.data.mealType === "lunch") {
      await tx
        .update(messMembers)
        .set({ lunch: nextBool })
        .where(eq(messMembers.id, membership.id));
    } else {
      await tx
        .update(messMembers)
        .set({ dinner: nextBool })
        .where(eq(messMembers.id, membership.id));
    }

    const [existing] = await tx
      .select({
        id: meals.id,
        lunchCount: meals.lunchCount,
        dinnerCount: meals.dinnerCount,
      })
      .from(meals)
      .where(
        and(
          eq(meals.messId, parsed.data.messId),
          eq(meals.userId, user.id),
          eq(meals.date, today)
        )
      )
      .limit(1);

    const prevCount =
      parsed.data.mealType === "lunch"
        ? (existing?.lunchCount ?? 0)
        : (existing?.dinnerCount ?? 0);
    const nextCount = nextBool ? Math.max(prevCount, 1) : 0;

    let mealId: string;
    if (parsed.data.mealType === "lunch") {
      const [upserted] = await tx
        .insert(meals)
        .values({
          messId: parsed.data.messId,
          userId: user.id,
          date: today,
          lunchCount: nextCount,
          dinnerCount: existing?.dinnerCount ?? 0,
          lunchUpdatedAt: now,
        })
        .onConflictDoUpdate({
          target: [meals.messId, meals.userId, meals.date],
          set: {
            lunchCount: nextCount,
            lunchUpdatedAt: now,
          },
        })
        .returning({ id: meals.id });
      mealId = upserted.id;
    } else {
      const [upserted] = await tx
        .insert(meals)
        .values({
          messId: parsed.data.messId,
          userId: user.id,
          date: today,
          lunchCount: existing?.lunchCount ?? 0,
          dinnerCount: nextCount,
          dinnerUpdatedAt: now,
        })
        .onConflictDoUpdate({
          target: [meals.messId, meals.userId, meals.date],
          set: {
            dinnerCount: nextCount,
            dinnerUpdatedAt: now,
          },
        })
        .returning({ id: meals.id });
      mealId = upserted.id;
    }

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: user.id,
      action: existing ? "UPDATE" : "CREATE",
      targetTable: "meals",
      targetId: mealId,
      oldData: {
        date: today,
        mealType: parsed.data.mealType,
        count: prevCount,
      },
      newData: {
        date: today,
        mealType: parsed.data.mealType,
        count: nextCount,
        switchOn: nextBool,
      },
      reason: "Daily switch toggled",
    });

    let managerIds: string[] = [];
    let alertMessage = "";
    if (membership.role !== "manager" && prevCount !== nextCount) {
      const mealLabel = parsed.data.mealType === "lunch" ? "Lunch" : "Dinner";
      alertMessage = `${user.name} toggled today's ${mealLabel} (${formatDhakaDateShort(today)}) from ${prevCount} to ${nextCount}.`;
      managerIds = await notifyMessManagers(
        tx,
        parsed.data.messId,
        user.id,
        alertMessage
      );
    }

    return { managerIds, alertMessage };
  });

  if (txResult.managerIds.length > 0) {
    after(() =>
      sendPushToUsers(txResult.managerIds, {
        title: "Meal switch updated",
        body: txResult.alertMessage,
        url: "/history",
      })
    );
  }

  updateTag(messTags.meals(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
  for (const managerId of txResult.managerIds) {
    updateTag(messTags.alerts(parsed.data.messId, managerId));
  }
}

export async function upsertMealCountAction(
  _prevState: MealActionState,
  formData: FormData
): Promise<MealActionState> {
  const parsed = UpsertMealSchema.safeParse({
    messId: formData.get("messId"),
    targetUserId: formData.get("targetUserId"),
    date: formData.get("date"),
    mealType: formData.get("mealType"),
    count: formData.get("count"),
    reason: formData.get("reason"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid meal input." };
  }

  const { user, membership } = await requireActionMessMember(
    parsed.data.messId
  );

  if (membership.role !== "manager") {
    if (parsed.data.targetUserId !== user.id) {
      return { error: "Only the manager can edit another member's meals." };
    }
    if (isPastDhakaDate(parsed.data.date)) {
      return { error: "Past dates are locked. Ask your manager to edit." };
    }
  }

  const targetMonth = parsed.data.date.slice(0, 7);
  const now = new Date();

  const txResult = await db.transaction(async (tx) => {
    if (membership.role !== "manager") {
      const [messRow] = await tx
        .select({ allowMemberMealToggle: messes.allowMemberMealToggle })
        .from(messes)
        .where(eq(messes.id, parsed.data.messId))
        .limit(1);
      if (!messRow?.allowMemberMealToggle) {
        return { error: "Meal edits are managed by the mess manager." as const };
      }
    }

    const [targetMembership] = await tx
      .select({
        id: messMembers.id,
        userName: users.name,
      })
      .from(messMembers)
      .innerJoin(users, eq(messMembers.userId, users.id))
      .where(
        and(
          eq(messMembers.messId, parsed.data.messId),
          eq(messMembers.userId, parsed.data.targetUserId)
        )
      )
      .limit(1);

    if (!targetMembership) {
      return { error: "Member not found in this mess." as const };
    }

    const isOpen = await ensureOpenMonth(tx, parsed.data.messId, targetMonth);
    if (!isOpen) {
      return { error: "This month is closed and locked." as const };
    }

    const [existing] = await tx
      .select({
        id: meals.id,
        lunchCount: meals.lunchCount,
        dinnerCount: meals.dinnerCount,
      })
      .from(meals)
      .where(
        and(
          eq(meals.messId, parsed.data.messId),
          eq(meals.userId, parsed.data.targetUserId),
          eq(meals.date, parsed.data.date)
        )
      )
      .limit(1);

    const prevCount =
      parsed.data.mealType === "lunch"
        ? (existing?.lunchCount ?? 0)
        : (existing?.dinnerCount ?? 0);

    let mealId: string;
    if (parsed.data.mealType === "lunch") {
      const [upserted] = await tx
        .insert(meals)
        .values({
          messId: parsed.data.messId,
          userId: parsed.data.targetUserId,
          date: parsed.data.date,
          lunchCount: parsed.data.count,
          dinnerCount: existing?.dinnerCount ?? 0,
          lunchUpdatedAt: now,
        })
        .onConflictDoUpdate({
          target: [meals.messId, meals.userId, meals.date],
          set: {
            lunchCount: parsed.data.count,
            lunchUpdatedAt: now,
          },
        })
        .returning({ id: meals.id });
      mealId = upserted.id;
    } else {
      const [upserted] = await tx
        .insert(meals)
        .values({
          messId: parsed.data.messId,
          userId: parsed.data.targetUserId,
          date: parsed.data.date,
          lunchCount: existing?.lunchCount ?? 0,
          dinnerCount: parsed.data.count,
          dinnerUpdatedAt: now,
        })
        .onConflictDoUpdate({
          target: [meals.messId, meals.userId, meals.date],
          set: {
            dinnerCount: parsed.data.count,
            dinnerUpdatedAt: now,
          },
        })
        .returning({ id: meals.id });
      mealId = upserted.id;
    }

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: user.id,
      action: existing ? "UPDATE" : "CREATE",
      targetTable: "meals",
      targetId: mealId,
      oldData: {
        targetUserId: parsed.data.targetUserId,
        targetName: targetMembership.userName,
        date: parsed.data.date,
        mealType: parsed.data.mealType,
        count: prevCount,
      },
      newData: {
        targetUserId: parsed.data.targetUserId,
        targetName: targetMembership.userName,
        date: parsed.data.date,
        mealType: parsed.data.mealType,
        count: parsed.data.count,
      },
      reason: parsed.data.reason,
    });

    let managerIds: string[] = [];
    let alertMessage = "";
    if (membership.role !== "manager") {
      const mealLabel = parsed.data.mealType === "lunch" ? "Lunch" : "Dinner";
      alertMessage = `${user.name} edited ${mealLabel} (${formatDhakaDateShort(parsed.data.date)}) from ${prevCount} to ${parsed.data.count}. Reason: ${parsed.data.reason}`;
      managerIds = await notifyMessManagers(
        tx,
        parsed.data.messId,
        user.id,
        alertMessage
      );
    }

    return { ok: true as const, managerIds, alertMessage };
  });

  if ("error" in txResult) {
    return { error: txResult.error };
  }

  if (txResult.managerIds.length > 0) {
    after(() =>
      sendPushToUsers(txResult.managerIds, {
        title: "Member meal edit",
        body: txResult.alertMessage,
        url: "/history",
      })
    );
  }

  updateTag(messTags.meals(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
  for (const managerId of txResult.managerIds) {
    updateTag(messTags.alerts(parsed.data.messId, managerId));
  }

  return { ok: true };
}

export async function markNotificationsReadAction(
  formData: FormData
): Promise<void> {
  const parsed = MarkReadSchema.safeParse({
    messId: formData.get("messId"),
  });
  if (!parsed.success) {
    throw new Error("Invalid mess ID");
  }

  const { user } = await requireActionMessMember(parsed.data.messId);

  await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(
        eq(notifications.messId, parsed.data.messId),
        eq(notifications.recipientUserId, user.id),
        eq(notifications.isRead, false)
      )
    );

  updateTag(messTags.alerts(parsed.data.messId, user.id));
}

export async function managerToggleMemberMealAction(
  formData: FormData
): Promise<void> {
  const parsed = ManagerToggleMealSchema.safeParse({
    messId: formData.get("messId"),
    targetUserId: formData.get("targetUserId"),
    date: formData.get("date"),
    mealType: formData.get("mealType"),
    nextValue: formData.get("nextValue"),
  });
  if (!parsed.success) {
    throw new Error("Invalid meal toggle request");
  }

  const { user: manager } = await requireActionMessManager(parsed.data.messId);
  const nextBool = parsed.data.nextValue === "true";
  const today = getDhakaToday();
  const targetMonth = parsed.data.date.slice(0, 7);
  const now = new Date();

  await db.transaction(async (tx) => {
    const isOpen = await ensureOpenMonth(tx, parsed.data.messId, targetMonth);
    if (!isOpen) {
      throw new Error("This month is closed.");
    }

    const [targetMembership] = await tx
      .select({
        id: messMembers.id,
        userName: users.name,
      })
      .from(messMembers)
      .innerJoin(users, eq(messMembers.userId, users.id))
      .where(
        and(
          eq(messMembers.messId, parsed.data.messId),
          eq(messMembers.userId, parsed.data.targetUserId),
          ne(messMembers.status, "inactive")
        )
      )
      .limit(1);

    if (!targetMembership) {
      throw new Error("Member not found in this mess.");
    }

    if (parsed.data.date === today) {
      await tx
        .update(messMembers)
        .set(
          parsed.data.mealType === "lunch"
            ? { lunch: nextBool }
            : { dinner: nextBool }
        )
        .where(eq(messMembers.id, targetMembership.id));
    }

    const [existing] = await tx
      .select({
        id: meals.id,
        lunchCount: meals.lunchCount,
        dinnerCount: meals.dinnerCount,
      })
      .from(meals)
      .where(
        and(
          eq(meals.messId, parsed.data.messId),
          eq(meals.userId, parsed.data.targetUserId),
          eq(meals.date, parsed.data.date)
        )
      )
      .limit(1);

    const prevCount =
      parsed.data.mealType === "lunch"
        ? (existing?.lunchCount ?? 0)
        : (existing?.dinnerCount ?? 0);
    const nextCount = nextBool ? Math.max(prevCount, 1) : 0;

    let mealId: string;
    if (parsed.data.mealType === "lunch") {
      const [upserted] = await tx
        .insert(meals)
        .values({
          messId: parsed.data.messId,
          userId: parsed.data.targetUserId,
          date: parsed.data.date,
          lunchCount: nextCount,
          dinnerCount: existing?.dinnerCount ?? 0,
          lunchUpdatedAt: now,
        })
        .onConflictDoUpdate({
          target: [meals.messId, meals.userId, meals.date],
          set: {
            lunchCount: nextCount,
            lunchUpdatedAt: now,
          },
        })
        .returning({ id: meals.id });
      mealId = upserted.id;
    } else {
      const [upserted] = await tx
        .insert(meals)
        .values({
          messId: parsed.data.messId,
          userId: parsed.data.targetUserId,
          date: parsed.data.date,
          lunchCount: existing?.lunchCount ?? 0,
          dinnerCount: nextCount,
          dinnerUpdatedAt: now,
        })
        .onConflictDoUpdate({
          target: [meals.messId, meals.userId, meals.date],
          set: {
            dinnerCount: nextCount,
            dinnerUpdatedAt: now,
          },
        })
        .returning({ id: meals.id });
      mealId = upserted.id;
    }

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: manager.id,
      action: existing ? "UPDATE" : "CREATE",
      targetTable: "meals",
      targetId: mealId,
      oldData: {
        targetUserId: parsed.data.targetUserId,
        targetName: targetMembership.userName,
        date: parsed.data.date,
        mealType: parsed.data.mealType,
        count: prevCount,
      },
      newData: {
        targetUserId: parsed.data.targetUserId,
        targetName: targetMembership.userName,
        date: parsed.data.date,
        mealType: parsed.data.mealType,
        count: nextCount,
        switchOn: nextBool,
      },
      reason: "Manager toggled meal in daily log",
    });
  });

  updateTag(messTags.meals(parsed.data.messId));
  updateTag(messTags.members(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
}
