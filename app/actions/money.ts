"use server";

import { and, eq, inArray } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { recordAuditLog } from "@/db/audit";
import { ensureOpenMonth } from "@/db/months";
import {
  billShares,
  bills,
  deposits,
  messMembers,
  users,
} from "@/db/schema";
import { requireActionMessMember } from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { parseBdtToPaisa, splitBillEqually } from "@/lib/money";
import { isValidDateString, isValidMonthString } from "@/lib/time";

export type MoneyActionState = {
  ok?: boolean;
  error?: string;
} | null;

const AddDepositSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  userId: z.string().uuid("Invalid member ID."),
  amount: z.string().trim().min(1, "Amount is required."),
  date: z.string().refine(isValidDateString, "Invalid deposit date."),
  note: z.string().trim().max(200, "Note is too long.").optional(),
});

const DeleteDepositSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  depositId: z.string().uuid("Invalid deposit ID."),
});

const AddBillSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  month: z.string().refine(isValidMonthString, "Invalid month."),
  title: z
    .string()
    .trim()
    .min(2, "Bill title must be at least 2 characters.")
    .max(80, "Bill title is too long."),
  totalAmount: z.string().trim().min(1, "Amount is required."),
  memberUserIds: z
    .array(z.string().uuid("Invalid member ID."))
    .min(1, "Select at least one member to split this bill."),
});

const DeleteBillSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  billId: z.string().uuid("Invalid bill ID."),
});

export async function addDepositAction(
  _prevState: MoneyActionState,
  formData: FormData
): Promise<MoneyActionState> {
  const parsed = AddDepositSchema.safeParse({
    messId: formData.get("messId"),
    userId: formData.get("userId"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    note:
      typeof formData.get("note") === "string"
        ? formData.get("note")
        : undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid deposit." };
  }

  const amountPaisa = parseBdtToPaisa(parsed.data.amount);
  if (amountPaisa === null || amountPaisa < 1) {
    return { error: "Enter a valid BDT amount greater than 0 (max 2 decimals)." };
  }

  const { user: actor } = await requireActionMessMember(parsed.data.messId);
  const targetMonth = parsed.data.date.slice(0, 7);
  const cleanNote = parsed.data.note?.trim() || null;

  const txResult = await db.transaction(async (tx) => {
    const isOpen = await ensureOpenMonth(tx, parsed.data.messId, targetMonth);
    if (!isOpen) {
      return { error: "This month is closed and locked." as const };
    }

    const [member] = await tx
      .select({ userId: users.id, name: users.name })
      .from(messMembers)
      .innerJoin(users, eq(messMembers.userId, users.id))
      .where(
        and(
          eq(messMembers.messId, parsed.data.messId),
          eq(messMembers.userId, parsed.data.userId)
        )
      )
      .limit(1);

    if (!member) {
      return { error: "Member not found in this mess." as const };
    }

    const [inserted] = await tx
      .insert(deposits)
      .values({
        messId: parsed.data.messId,
        userId: member.userId,
        amount: amountPaisa,
        date: parsed.data.date,
        note: cleanNote,
        createdBy: actor.id,
      })
      .returning({ id: deposits.id });

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: actor.id,
      action: "CREATE",
      targetTable: "deposits",
      targetId: inserted.id,
      newData: {
        memberName: member.name,
        amountPaisa,
        date: parsed.data.date,
        note: cleanNote,
      },
      reason: cleanNote ?? "Recorded cash deposit",
    });

    return { ok: true as const };
  });

  if ("error" in txResult) {
    return { error: txResult.error };
  }

  updateTag(messTags.money(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
  return { ok: true };
}

export async function deleteDepositAction(formData: FormData): Promise<void> {
  const parsed = DeleteDepositSchema.safeParse({
    messId: formData.get("messId"),
    depositId: formData.get("depositId"),
  });
  if (!parsed.success) {
    throw new Error("Invalid deposit delete request");
  }

  const { user, membership } = await requireActionMessMember(
    parsed.data.messId
  );

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: deposits.id,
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
          eq(deposits.id, parsed.data.depositId),
          eq(deposits.messId, parsed.data.messId)
        )
      )
      .limit(1);

    if (!existing) {
      throw new Error("Deposit not found.");
    }

    if (membership.role !== "manager" && existing.createdBy !== user.id) {
      throw new Error("Only the manager or creator can delete this deposit.");
    }

    const isOpen = await ensureOpenMonth(
      tx,
      parsed.data.messId,
      existing.date.slice(0, 7)
    );
    if (!isOpen) {
      throw new Error("This month is closed.");
    }

    await tx.delete(deposits).where(eq(deposits.id, existing.id));

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: user.id,
      action: "DELETE",
      targetTable: "deposits",
      targetId: existing.id,
      oldData: {
        memberName: existing.memberName,
        amountPaisa: existing.amount,
        date: existing.date,
        note: existing.note,
      },
      reason: "Deleted deposit entry",
    });
  });

  updateTag(messTags.money(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
}

export async function addBillAction(
  _prevState: MoneyActionState,
  formData: FormData
): Promise<MoneyActionState> {
  const rawMemberIds = formData
    .getAll("memberUserIds")
    .filter((v): v is string => typeof v === "string");

  const parsed = AddBillSchema.safeParse({
    messId: formData.get("messId"),
    month: formData.get("month"),
    title: formData.get("title"),
    totalAmount: formData.get("totalAmount"),
    memberUserIds: Array.from(new Set(rawMemberIds)),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid bill input." };
  }

  const totalPaisa = parseBdtToPaisa(parsed.data.totalAmount);
  if (totalPaisa === null || totalPaisa < 1) {
    return { error: "Enter a valid BDT amount greater than 0 (max 2 decimals)." };
  }

  const { user: actor } = await requireActionMessMember(parsed.data.messId);

  const txResult = await db.transaction(async (tx) => {
    const isOpen = await ensureOpenMonth(
      tx,
      parsed.data.messId,
      parsed.data.month
    );
    if (!isOpen) {
      return { error: "This month is closed and locked." as const };
    }

    const validMembers = await tx
      .select({ userId: messMembers.userId })
      .from(messMembers)
      .where(
        and(
          eq(messMembers.messId, parsed.data.messId),
          inArray(messMembers.userId, parsed.data.memberUserIds)
        )
      );

    if (validMembers.length !== parsed.data.memberUserIds.length) {
      return {
        error: "One or more selected members do not belong to this mess." as const,
      };
    }

    const shares = splitBillEqually(totalPaisa, parsed.data.memberUserIds);

    const [insertedBill] = await tx
      .insert(bills)
      .values({
        messId: parsed.data.messId,
        month: parsed.data.month,
        title: parsed.data.title,
        totalAmount: totalPaisa,
        addedBy: actor.id,
      })
      .returning({ id: bills.id });

    await tx.insert(billShares).values(
      shares.map((s) => ({
        billId: insertedBill.id,
        userId: s.userId,
        shareAmount: s.shareAmount,
      }))
    );

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: actor.id,
      action: "CREATE",
      targetTable: "bills",
      targetId: insertedBill.id,
      newData: {
        title: parsed.data.title,
        month: parsed.data.month,
        totalAmountPaisa: totalPaisa,
        splitCount: shares.length,
      },
      reason: `Added ${parsed.data.title} (${shares.length}-way split)`,
    });

    return { ok: true as const };
  });

  if ("error" in txResult) {
    return { error: txResult.error };
  }

  updateTag(messTags.money(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
  return { ok: true };
}

export async function deleteBillAction(formData: FormData): Promise<void> {
  const parsed = DeleteBillSchema.safeParse({
    messId: formData.get("messId"),
    billId: formData.get("billId"),
  });
  if (!parsed.success) {
    throw new Error("Invalid bill delete request");
  }

  const { user, membership } = await requireActionMessMember(
    parsed.data.messId
  );

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: bills.id,
        month: bills.month,
        title: bills.title,
        totalAmount: bills.totalAmount,
        addedBy: bills.addedBy,
      })
      .from(bills)
      .where(
        and(
          eq(bills.id, parsed.data.billId),
          eq(bills.messId, parsed.data.messId)
        )
      )
      .limit(1);

    if (!existing) {
      throw new Error("Bill not found.");
    }

    if (membership.role !== "manager" && existing.addedBy !== user.id) {
      throw new Error("Only the manager or creator can delete this bill.");
    }

    const isOpen = await ensureOpenMonth(tx, parsed.data.messId, existing.month);
    if (!isOpen) {
      throw new Error("This month is closed.");
    }

    await tx.delete(bills).where(eq(bills.id, existing.id));

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: user.id,
      action: "DELETE",
      targetTable: "bills",
      targetId: existing.id,
      oldData: {
        title: existing.title,
        month: existing.month,
        totalAmountPaisa: existing.totalAmount,
      },
      reason: "Deleted optional bill",
    });
  });

  updateTag(messTags.money(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
}
