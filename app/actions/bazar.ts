"use server";

import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { recordAuditLog } from "@/db/audit";
import { ensureOpenMonth } from "@/db/months";
import {
  bazarExpenses,
  bazarSchedule,
  messMembers,
  shoppingList,
  users,
} from "@/db/schema";
import { requireActionMessMember } from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { parseBdtToPaisa } from "@/lib/money";
import { getDhakaMonth, isValidDateString } from "@/lib/time";

export type BazarActionState = {
  ok?: boolean;
  error?: string;
} | null;

const AddShoppingItemSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  itemName: z
    .string()
    .trim()
    .min(2, "Item name must be at least 2 characters.")
    .max(100, "Item name is too long."),
  quantity: z.string().trim().max(50, "Quantity is too long.").optional(),
});

const ToggleShoppingItemSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  itemId: z.string().uuid("Invalid item ID."),
  nextBought: z.enum(["true", "false"]),
});

const DeleteShoppingItemSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  itemId: z.string().uuid("Invalid item ID."),
});

const AssignDutySchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  date: z.string().refine(isValidDateString, "Invalid duty date."),
  assignedUserId: z.string().uuid("Invalid member ID."),
});

const SwapDutySchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  scheduleIdA: z.string().uuid("Invalid first duty slot."),
  scheduleIdB: z.string().uuid("Invalid second duty slot."),
  reason: z
    .string()
    .trim()
    .min(2, "Add a short reason (at least 2 characters).")
    .max(200, "Reason is too long."),
});

const ToggleDutyStatusSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  scheduleId: z.string().uuid("Invalid schedule ID."),
  nextStatus: z.enum(["done", "pending"]),
});

const AddExpenseSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  date: z.string().refine(isValidDateString, "Invalid expense date."),
  amount: z.string().trim().min(1, "Amount is required."),
  paidByUserId: z.string().uuid("Invalid payer member."),
  paidFrom: z.enum(["mess_fund", "personal"]),
  notes: z.string().trim().max(240, "Notes are too long.").optional(),
});

const DeleteExpenseSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  expenseId: z.string().uuid("Invalid expense ID."),
});

export async function addShoppingItemAction(
  _prevState: BazarActionState,
  formData: FormData
): Promise<BazarActionState> {
  const parsed = AddShoppingItemSchema.safeParse({
    messId: formData.get("messId"),
    itemName: formData.get("itemName"),
    quantity:
      typeof formData.get("quantity") === "string"
        ? formData.get("quantity")
        : undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid item." };
  }

  const { user } = await requireActionMessMember(parsed.data.messId);
  const currentMonth = getDhakaMonth();
  const cleanQty = parsed.data.quantity?.trim() || null;

  const txResult = await db.transaction(async (tx) => {
    const isOpen = await ensureOpenMonth(tx, parsed.data.messId, currentMonth);
    if (!isOpen) {
      return { error: "Current month is closed and locked." as const };
    }

    const [inserted] = await tx
      .insert(shoppingList)
      .values({
        messId: parsed.data.messId,
        itemName: parsed.data.itemName,
        quantity: cleanQty,
        addedBy: user.id,
      })
      .returning({ id: shoppingList.id });

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: user.id,
      action: "CREATE",
      targetTable: "shopping_list",
      targetId: inserted.id,
      newData: { itemName: parsed.data.itemName, quantity: cleanQty },
      reason: "Added item to shopping list",
    });

    return { ok: true as const };
  });

  if ("error" in txResult) {
    return { error: txResult.error };
  }

  updateTag(messTags.bazar(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
  return { ok: true };
}

export async function toggleShoppingItemAction(
  formData: FormData
): Promise<void> {
  const parsed = ToggleShoppingItemSchema.safeParse({
    messId: formData.get("messId"),
    itemId: formData.get("itemId"),
    nextBought: formData.get("nextBought"),
  });
  if (!parsed.success) {
    throw new Error("Invalid shopping item request");
  }

  const { user } = await requireActionMessMember(parsed.data.messId);
  const nextBool = parsed.data.nextBought === "true";
  const currentMonth = getDhakaMonth();

  await db.transaction(async (tx) => {
    const isOpen = await ensureOpenMonth(tx, parsed.data.messId, currentMonth);
    if (!isOpen) {
      throw new Error("Current month is closed.");
    }

    const [existing] = await tx
      .select({
        id: shoppingList.id,
        itemName: shoppingList.itemName,
        isBought: shoppingList.isBought,
      })
      .from(shoppingList)
      .where(
        and(
          eq(shoppingList.id, parsed.data.itemId),
          eq(shoppingList.messId, parsed.data.messId),
          isNull(shoppingList.archivedAt)
        )
      )
      .limit(1);

    if (!existing) {
      throw new Error("Shopping item not found.");
    }

    await tx
      .update(shoppingList)
      .set({ isBought: nextBool })
      .where(eq(shoppingList.id, existing.id));

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: user.id,
      action: "UPDATE",
      targetTable: "shopping_list",
      targetId: existing.id,
      oldData: { itemName: existing.itemName, isBought: existing.isBought },
      newData: { itemName: existing.itemName, isBought: nextBool },
      reason: nextBool ? "Marked item as bought" : "Unmarked item",
    });
  });

  updateTag(messTags.bazar(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
}

export async function deleteShoppingItemAction(
  formData: FormData
): Promise<void> {
  const parsed = DeleteShoppingItemSchema.safeParse({
    messId: formData.get("messId"),
    itemId: formData.get("itemId"),
  });
  if (!parsed.success) {
    throw new Error("Invalid shopping item request");
  }

  const { user } = await requireActionMessMember(parsed.data.messId);
  const currentMonth = getDhakaMonth();

  await db.transaction(async (tx) => {
    const isOpen = await ensureOpenMonth(tx, parsed.data.messId, currentMonth);
    if (!isOpen) {
      throw new Error("Current month is closed.");
    }

    const [deleted] = await tx
      .delete(shoppingList)
      .where(
        and(
          eq(shoppingList.id, parsed.data.itemId),
          eq(shoppingList.messId, parsed.data.messId),
          isNull(shoppingList.archivedAt)
        )
      )
      .returning({
        id: shoppingList.id,
        itemName: shoppingList.itemName,
        quantity: shoppingList.quantity,
      });

    if (!deleted) {
      throw new Error("Shopping item not found.");
    }

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: user.id,
      action: "DELETE",
      targetTable: "shopping_list",
      targetId: deleted.id,
      oldData: {
        itemName: deleted.itemName,
        quantity: deleted.quantity,
      },
      reason: "Removed item from shopping list",
    });
  });

  updateTag(messTags.bazar(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
}

export async function assignBazarDutyAction(
  _prevState: BazarActionState,
  formData: FormData
): Promise<BazarActionState> {
  const parsed = AssignDutySchema.safeParse({
    messId: formData.get("messId"),
    date: formData.get("date"),
    assignedUserId: formData.get("assignedUserId"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid duty input." };
  }

  const { user } = await requireActionMessMember(parsed.data.messId);
  const targetMonth = parsed.data.date.slice(0, 7);

  const txResult = await db.transaction(async (tx) => {
    const isOpen = await ensureOpenMonth(tx, parsed.data.messId, targetMonth);
    if (!isOpen) {
      return { error: "This month is closed and locked." as const };
    }

    const [targetMember] = await tx
      .select({ userId: users.id, name: users.name })
      .from(messMembers)
      .innerJoin(users, eq(messMembers.userId, users.id))
      .where(
        and(
          eq(messMembers.messId, parsed.data.messId),
          eq(messMembers.userId, parsed.data.assignedUserId),
          ne(messMembers.status, "inactive")
        )
      )
      .limit(1);

    if (!targetMember) {
      return { error: "Selected shopper is not active in this mess." as const };
    }

    const [existing] = await tx
      .select({
        id: bazarSchedule.id,
        assignedUserId: bazarSchedule.assignedUserId,
        assignedName: users.name,
      })
      .from(bazarSchedule)
      .innerJoin(users, eq(bazarSchedule.assignedUserId, users.id))
      .where(
        and(
          eq(bazarSchedule.messId, parsed.data.messId),
          eq(bazarSchedule.date, parsed.data.date)
        )
      )
      .limit(1);

    if (existing) {
      await tx
        .update(bazarSchedule)
        .set({
          assignedUserId: parsed.data.assignedUserId,
          status: "pending",
        })
        .where(eq(bazarSchedule.id, existing.id));

      await recordAuditLog(tx, {
        messId: parsed.data.messId,
        actorUserId: user.id,
        action: "UPDATE",
        targetTable: "bazar_schedule",
        targetId: existing.id,
        oldData: {
          date: parsed.data.date,
          assignedName: existing.assignedName,
        },
        newData: {
          date: parsed.data.date,
          assignedName: targetMember.name,
        },
        reason: "Updated bazar duty shopper",
      });
    } else {
      const [inserted] = await tx
        .insert(bazarSchedule)
        .values({
          messId: parsed.data.messId,
          date: parsed.data.date,
          assignedUserId: parsed.data.assignedUserId,
          status: "pending",
        })
        .returning({ id: bazarSchedule.id });

      await recordAuditLog(tx, {
        messId: parsed.data.messId,
        actorUserId: user.id,
        action: "CREATE",
        targetTable: "bazar_schedule",
        targetId: inserted.id,
        newData: {
          date: parsed.data.date,
          assignedName: targetMember.name,
        },
        reason: "Assigned bazar duty date",
      });
    }

    return { ok: true as const };
  });

  if ("error" in txResult) {
    return { error: txResult.error };
  }

  updateTag(messTags.bazar(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
  return { ok: true };
}

export async function swapBazarDutyAction(
  _prevState: BazarActionState,
  formData: FormData
): Promise<BazarActionState> {
  const parsed = SwapDutySchema.safeParse({
    messId: formData.get("messId"),
    scheduleIdA: formData.get("scheduleIdA"),
    scheduleIdB: formData.get("scheduleIdB"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid swap request." };
  }

  if (parsed.data.scheduleIdA === parsed.data.scheduleIdB) {
    return { error: "Pick two different dates to swap." };
  }

  const { user } = await requireActionMessMember(parsed.data.messId);

  const txResult = await db.transaction(async (tx) => {
    const rows = await tx
      .select({
        id: bazarSchedule.id,
        date: bazarSchedule.date,
        assignedUserId: bazarSchedule.assignedUserId,
        assignedName: users.name,
      })
      .from(bazarSchedule)
      .innerJoin(users, eq(bazarSchedule.assignedUserId, users.id))
      .where(
        and(
          eq(bazarSchedule.messId, parsed.data.messId),
          inArray(bazarSchedule.id, [
            parsed.data.scheduleIdA,
            parsed.data.scheduleIdB,
          ])
        )
      );

    const rowA = rows.find((r) => r.id === parsed.data.scheduleIdA);
    const rowB = rows.find((r) => r.id === parsed.data.scheduleIdB);

    if (!rowA || !rowB) {
      return { error: "Selected duty dates were not found." as const };
    }

    const monthAOpen = await ensureOpenMonth(
      tx,
      parsed.data.messId,
      rowA.date.slice(0, 7)
    );
    const monthBOpen = await ensureOpenMonth(
      tx,
      parsed.data.messId,
      rowB.date.slice(0, 7)
    );
    if (!monthAOpen || !monthBOpen) {
      return { error: "Cannot swap duties inside a closed month." as const };
    }

    await tx
      .update(bazarSchedule)
      .set({ assignedUserId: rowB.assignedUserId, status: "swapped" })
      .where(eq(bazarSchedule.id, rowA.id));

    await tx
      .update(bazarSchedule)
      .set({ assignedUserId: rowA.assignedUserId, status: "swapped" })
      .where(eq(bazarSchedule.id, rowB.id));

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: user.id,
      action: "UPDATE",
      targetTable: "bazar_schedule",
      targetId: rowA.id,
      oldData: {
        dateA: rowA.date,
        shopperA: rowA.assignedName,
        dateB: rowB.date,
        shopperB: rowB.assignedName,
      },
      newData: {
        dateA: rowA.date,
        shopperA: rowB.assignedName,
        dateB: rowB.date,
        shopperB: rowA.assignedName,
      },
      reason: parsed.data.reason,
    });

    return { ok: true as const };
  });

  if ("error" in txResult) {
    return { error: txResult.error };
  }

  updateTag(messTags.bazar(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
  return { ok: true };
}

export async function toggleBazarDutyStatusAction(
  formData: FormData
): Promise<void> {
  const parsed = ToggleDutyStatusSchema.safeParse({
    messId: formData.get("messId"),
    scheduleId: formData.get("scheduleId"),
    nextStatus: formData.get("nextStatus"),
  });
  if (!parsed.success) {
    throw new Error("Invalid duty status request");
  }

  const { user } = await requireActionMessMember(parsed.data.messId);

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: bazarSchedule.id,
        date: bazarSchedule.date,
        status: bazarSchedule.status,
        assignedName: users.name,
      })
      .from(bazarSchedule)
      .innerJoin(users, eq(bazarSchedule.assignedUserId, users.id))
      .where(
        and(
          eq(bazarSchedule.id, parsed.data.scheduleId),
          eq(bazarSchedule.messId, parsed.data.messId)
        )
      )
      .limit(1);

    if (!existing) {
      throw new Error("Schedule entry not found.");
    }

    const isOpen = await ensureOpenMonth(
      tx,
      parsed.data.messId,
      existing.date.slice(0, 7)
    );
    if (!isOpen) {
      throw new Error("This month is closed.");
    }

    await tx
      .update(bazarSchedule)
      .set({ status: parsed.data.nextStatus })
      .where(eq(bazarSchedule.id, existing.id));

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: user.id,
      action: "UPDATE",
      targetTable: "bazar_schedule",
      targetId: existing.id,
      oldData: {
        date: existing.date,
        assignedName: existing.assignedName,
        status: existing.status,
      },
      newData: {
        date: existing.date,
        assignedName: existing.assignedName,
        status: parsed.data.nextStatus,
      },
      reason:
        parsed.data.nextStatus === "done"
          ? "Marked bazar duty done"
          : "Reopened bazar duty",
    });
  });

  updateTag(messTags.bazar(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
}

export async function addBazarExpenseAction(
  _prevState: BazarActionState,
  formData: FormData
): Promise<BazarActionState> {
  const parsed = AddExpenseSchema.safeParse({
    messId: formData.get("messId"),
    date: formData.get("date"),
    amount: formData.get("amount"),
    paidByUserId: formData.get("paidByUserId"),
    paidFrom: formData.get("paidFrom"),
    notes:
      typeof formData.get("notes") === "string"
        ? formData.get("notes")
        : undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid expense." };
  }

  const amountPaisa = parseBdtToPaisa(parsed.data.amount);
  if (amountPaisa === null || amountPaisa < 1) {
    return { error: "Enter a valid BDT amount greater than 0 (max 2 decimals)." };
  }

  const { user } = await requireActionMessMember(parsed.data.messId);
  const targetMonth = parsed.data.date.slice(0, 7);
  const cleanNotes = parsed.data.notes?.trim() || null;

  const txResult = await db.transaction(async (tx) => {
    const isOpen = await ensureOpenMonth(tx, parsed.data.messId, targetMonth);
    if (!isOpen) {
      return { error: "This month is closed and locked." as const };
    }

    const [payer] = await tx
      .select({ userId: users.id, name: users.name })
      .from(messMembers)
      .innerJoin(users, eq(messMembers.userId, users.id))
      .where(
        and(
          eq(messMembers.messId, parsed.data.messId),
          eq(messMembers.userId, parsed.data.paidByUserId)
        )
      )
      .limit(1);

    if (!payer) {
      return { error: "Selected shopper is not a member of this mess." as const };
    }

    const [inserted] = await tx
      .insert(bazarExpenses)
      .values({
        messId: parsed.data.messId,
        paidByUserId: payer.userId,
        paidFrom: parsed.data.paidFrom,
        date: parsed.data.date,
        amount: amountPaisa,
        notes: cleanNotes,
      })
      .returning({ id: bazarExpenses.id });

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: user.id,
      action: "CREATE",
      targetTable: "bazar_expenses",
      targetId: inserted.id,
      newData: {
        date: parsed.data.date,
        amountPaisa,
        paidByName: payer.name,
        paidFrom: parsed.data.paidFrom,
        notes: cleanNotes,
      },
      reason: cleanNotes ?? "Logged bazar expense",
    });

    return { ok: true as const };
  });

  if ("error" in txResult) {
    return { error: txResult.error };
  }

  updateTag(messTags.bazar(parsed.data.messId));
  updateTag(messTags.money(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
  return { ok: true };
}

export async function deleteBazarExpenseAction(
  formData: FormData
): Promise<void> {
  const parsed = DeleteExpenseSchema.safeParse({
    messId: formData.get("messId"),
    expenseId: formData.get("expenseId"),
  });
  if (!parsed.success) {
    throw new Error("Invalid expense delete request");
  }

  const { user, membership } = await requireActionMessMember(
    parsed.data.messId
  );

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: bazarExpenses.id,
        paidByUserId: bazarExpenses.paidByUserId,
        paidByName: users.name,
        paidFrom: bazarExpenses.paidFrom,
        date: bazarExpenses.date,
        amount: bazarExpenses.amount,
        notes: bazarExpenses.notes,
      })
      .from(bazarExpenses)
      .innerJoin(users, eq(bazarExpenses.paidByUserId, users.id))
      .where(
        and(
          eq(bazarExpenses.id, parsed.data.expenseId),
          eq(bazarExpenses.messId, parsed.data.messId)
        )
      )
      .limit(1);

    if (!existing) {
      throw new Error("Expense not found.");
    }

    if (membership.role !== "manager" && existing.paidByUserId !== user.id) {
      throw new Error("Only the manager or payer can remove this expense.");
    }

    const isOpen = await ensureOpenMonth(
      tx,
      parsed.data.messId,
      existing.date.slice(0, 7)
    );
    if (!isOpen) {
      throw new Error("This month is closed.");
    }

    await tx
      .delete(bazarExpenses)
      .where(eq(bazarExpenses.id, existing.id));

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: user.id,
      action: "DELETE",
      targetTable: "bazar_expenses",
      targetId: existing.id,
      oldData: {
        date: existing.date,
        amountPaisa: existing.amount,
        paidByName: existing.paidByName,
        paidFrom: existing.paidFrom,
        notes: existing.notes,
      },
      reason: "Deleted bazar expense",
    });
  });

  updateTag(messTags.bazar(parsed.data.messId));
  updateTag(messTags.money(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
}
