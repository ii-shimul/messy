import { and, eq, isNull } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { after, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { recordAuditLog } from "@/db/audit";
import { ensureOpenMonth } from "@/db/months";
import {
  bazarExpenses,
  deposits,
  meals,
  messMembers,
  messes,
  notifications,
  shoppingList,
  users,
} from "@/db/schema";
import { requireActionMessMember, requireActionUser } from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { parseBdtToPaisa } from "@/lib/money";
import { sendPushToUsers } from "@/lib/push";
import {
  formatDhakaDateShort,
  getDhakaMonth,
  getDhakaToday,
  isPastDhakaDate,
  isValidDateString,
} from "@/lib/time";

const MAX_CLOCK_FUTURE_MS = 5 * 60 * 1000;
const MAX_CLOCK_PAST_MS = 7 * 24 * 60 * 60 * 1000;

const MealToggleOpSchema = z.object({
  type: z.literal("meal_toggle"),
  messId: z.string().uuid(),
  date: z.string().refine(isValidDateString, "Invalid date."),
  mealType: z.enum(["lunch", "dinner"]),
  nextValue: z.boolean(),
});

const MealUpsertOpSchema = z.object({
  type: z.literal("meal_upsert"),
  messId: z.string().uuid(),
  targetUserId: z.string().uuid(),
  date: z.string().refine(isValidDateString, "Invalid date."),
  mealType: z.enum(["lunch", "dinner"]),
  count: z.number().int().min(0).max(20),
  reason: z.string().trim().min(2).max(200),
});

const ShoppingAddOpSchema = z.object({
  type: z.literal("shopping_add"),
  messId: z.string().uuid(),
  itemId: z.string().uuid(),
  itemName: z.string().trim().min(2).max(100),
  quantity: z.string().trim().max(50).optional(),
});

const ShoppingToggleOpSchema = z.object({
  type: z.literal("shopping_toggle"),
  messId: z.string().uuid(),
  itemId: z.string().uuid(),
  nextBought: z.boolean(),
});

const BazarExpenseAddOpSchema = z.object({
  type: z.literal("bazar_expense_add"),
  messId: z.string().uuid(),
  expenseId: z.string().uuid(),
  date: z.string().refine(isValidDateString, "Invalid date."),
  amount: z.string().trim().min(1),
  paidByUserId: z.string().uuid(),
  paidFrom: z.enum(["mess_fund", "personal"]),
  notes: z.string().trim().max(240).optional(),
});

const DepositAddOpSchema = z.object({
  type: z.literal("deposit_add"),
  messId: z.string().uuid(),
  depositId: z.string().uuid(),
  userId: z.string().uuid(),
  amount: z.string().trim().min(1),
  date: z.string().refine(isValidDateString, "Invalid date."),
  note: z.string().trim().max(200).optional(),
});

const SyncEnvelopeSchema = z.object({
  ops: z
    .array(
      z.object({
        clientId: z.string().uuid(),
        offlineCreatedAt: z.string().min(1),
        op: z.discriminatedUnion("type", [
          MealToggleOpSchema,
          MealUpsertOpSchema,
          ShoppingAddOpSchema,
          ShoppingToggleOpSchema,
          BazarExpenseAddOpSchema,
          DepositAddOpSchema,
        ]),
      })
    )
    .min(1)
    .max(50),
});

export type SyncItemResultStatus =
  | "applied"
  | "duplicate"
  | "conflict_skipped"
  | "rejected";

export type SyncItemResult = {
  clientId: string;
  status: SyncItemResultStatus;
  error?: string;
};

type PushJob = {
  recipientIds: string[];
  title: string;
  body: string;
};

export async function POST(request: Request) {
  try {
    await requireActionUser();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = SyncEnvelopeSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid sync payload." },
      { status: 400 }
    );
  }

  const now = new Date();
  const todayDhaka = getDhakaToday(now);
  const currentMonth = getDhakaMonth(now);
  const results: SyncItemResult[] = [];
  const tagsToInvalidate = new Set<string>();
  const pushJobs: PushJob[] = [];

  for (const item of parsed.data.ops) {
    const offlineDate = new Date(item.offlineCreatedAt);
    if (
      Number.isNaN(offlineDate.getTime()) ||
      offlineDate.getTime() > now.getTime() + MAX_CLOCK_FUTURE_MS ||
      offlineDate.getTime() < now.getTime() - MAX_CLOCK_PAST_MS
    ) {
      results.push({
        clientId: item.clientId,
        status: "rejected",
        error: "Offline timestamp is out of allowed sync window.",
      });
      continue;
    }

    const op = item.op;
    let memberCtx: Awaited<ReturnType<typeof requireActionMessMember>>;
    try {
      memberCtx = await requireActionMessMember(op.messId);
    } catch {
      results.push({
        clientId: item.clientId,
        status: "rejected",
        error: "You are not an active member of this mess.",
      });
      continue;
    }

    const { user, membership } = memberCtx;

    try {
      if (op.type === "meal_toggle") {
        if (membership.role !== "manager" && isPastDhakaDate(op.date, now)) {
          results.push({
            clientId: item.clientId,
            status: "rejected",
            error: "Past date is locked for member edits.",
          });
          continue;
        }

        const res = await db.transaction(async (tx) => {
          if (membership.role !== "manager") {
            const [messRow] = await tx
              .select({ allowMemberMealToggle: messes.allowMemberMealToggle })
              .from(messes)
              .where(eq(messes.id, op.messId))
              .limit(1);
            if (!messRow?.allowMemberMealToggle) {
              return {
                status: "rejected" as const,
                error: "Daily meal switches are managed by the mess manager.",
              };
            }
          }

          const isOpen = await ensureOpenMonth(
            tx,
            op.messId,
            op.date.slice(0, 7)
          );
          if (!isOpen) {
            return { status: "rejected" as const, error: "Month is closed." };
          }

          const [existing] = await tx
            .select({
              id: meals.id,
              lunchCount: meals.lunchCount,
              dinnerCount: meals.dinnerCount,
              lunchUpdatedAt: meals.lunchUpdatedAt,
              dinnerUpdatedAt: meals.dinnerUpdatedAt,
            })
            .from(meals)
            .where(
              and(
                eq(meals.messId, op.messId),
                eq(meals.userId, user.id),
                eq(meals.date, op.date)
              )
            )
            .limit(1);

          const existingUpdatedAt =
            op.mealType === "lunch"
              ? existing?.lunchUpdatedAt
              : existing?.dinnerUpdatedAt;

          if (
            existingUpdatedAt &&
            offlineDate.getTime() < existingUpdatedAt.getTime()
          ) {
            return { status: "conflict_skipped" as const };
          }

          if (op.date === todayDhaka) {
            await tx
              .update(messMembers)
              .set(
                op.mealType === "lunch"
                  ? { lunch: op.nextValue }
                  : { dinner: op.nextValue }
              )
              .where(eq(messMembers.id, membership.id));
          }

          const prevCount =
            op.mealType === "lunch"
              ? (existing?.lunchCount ?? 0)
              : (existing?.dinnerCount ?? 0);
          const nextCount = op.nextValue ? Math.max(prevCount, 1) : 0;

          const [upserted] = await tx
            .insert(meals)
            .values(
              op.mealType === "lunch"
                ? {
                    messId: op.messId,
                    userId: user.id,
                    date: op.date,
                    lunchCount: nextCount,
                    dinnerCount: existing?.dinnerCount ?? 0,
                    lunchUpdatedAt: offlineDate,
                  }
                : {
                    messId: op.messId,
                    userId: user.id,
                    date: op.date,
                    lunchCount: existing?.lunchCount ?? 0,
                    dinnerCount: nextCount,
                    dinnerUpdatedAt: offlineDate,
                  }
            )
            .onConflictDoUpdate({
              target: [meals.messId, meals.userId, meals.date],
              set:
                op.mealType === "lunch"
                  ? { lunchCount: nextCount, lunchUpdatedAt: offlineDate }
                  : { dinnerCount: nextCount, dinnerUpdatedAt: offlineDate },
            })
            .returning({ id: meals.id });

          await recordAuditLog(tx, {
            messId: op.messId,
            actorUserId: user.id,
            action: existing ? "UPDATE" : "CREATE",
            targetTable: "meals",
            targetId: upserted.id,
            oldData: { date: op.date, mealType: op.mealType, count: prevCount },
            newData: {
              date: op.date,
              mealType: op.mealType,
              count: nextCount,
              switchOn: op.nextValue,
            },
            reason: "Daily switch toggled (offline sync)",
            offlineCreatedAt: offlineDate,
          });

          if (membership.role !== "manager" && prevCount !== nextCount) {
            const managers = await tx
              .select({ userId: messMembers.userId })
              .from(messMembers)
              .where(
                and(
                  eq(messMembers.messId, op.messId),
                  eq(messMembers.role, "manager"),
                  eq(messMembers.status, "active")
                )
              );
            if (managers.length > 0) {
              const mealLabel = op.mealType === "lunch" ? "Lunch" : "Dinner";
              const msg = `${user.name} toggled ${mealLabel} (${formatDhakaDateShort(op.date)}) from ${prevCount} to ${nextCount}.`;
              await tx.insert(notifications).values(
                managers.map((m) => ({
                  messId: op.messId,
                  recipientUserId: m.userId,
                  actorUserId: user.id,
                  type: "meal_edit",
                  message: msg,
                }))
              );
              const mgrIds = managers.map((m) => m.userId);
              for (const mId of mgrIds) {
                tagsToInvalidate.add(messTags.alerts(op.messId, mId));
              }
              pushJobs.push({
                recipientIds: mgrIds,
                title: "Meal switch synced",
                body: msg,
              });
            }
          }

          return { status: "applied" as const };
        });

        results.push({ clientId: item.clientId, ...res });
        if (res.status === "applied") {
          tagsToInvalidate.add(messTags.meals(op.messId));
          tagsToInvalidate.add(messTags.history(op.messId));
        }
      } else if (op.type === "meal_upsert") {
        if (membership.role !== "manager") {
          if (op.targetUserId !== user.id) {
            results.push({
              clientId: item.clientId,
              status: "rejected",
              error: "Only the manager can edit another member's meals.",
            });
            continue;
          }
          if (isPastDhakaDate(op.date, now)) {
            results.push({
              clientId: item.clientId,
              status: "rejected",
              error: "Past dates are locked for member edits.",
            });
            continue;
          }
        }

        const res = await db.transaction(async (tx) => {
          if (membership.role !== "manager") {
            const [messRow] = await tx
              .select({ allowMemberMealToggle: messes.allowMemberMealToggle })
              .from(messes)
              .where(eq(messes.id, op.messId))
              .limit(1);
            if (!messRow?.allowMemberMealToggle) {
              return {
                status: "rejected" as const,
                error: "Meal edits are managed by the mess manager.",
              };
            }
          }

          const [targetMember] = await tx
            .select({ id: messMembers.id, name: users.name })
            .from(messMembers)
            .innerJoin(users, eq(messMembers.userId, users.id))
            .where(
              and(
                eq(messMembers.messId, op.messId),
                eq(messMembers.userId, op.targetUserId)
              )
            )
            .limit(1);

          if (!targetMember) {
            return { status: "rejected" as const, error: "Member not found." };
          }

          const isOpen = await ensureOpenMonth(
            tx,
            op.messId,
            op.date.slice(0, 7)
          );
          if (!isOpen) {
            return { status: "rejected" as const, error: "Month is closed." };
          }

          const [existing] = await tx
            .select({
              id: meals.id,
              lunchCount: meals.lunchCount,
              dinnerCount: meals.dinnerCount,
              lunchUpdatedAt: meals.lunchUpdatedAt,
              dinnerUpdatedAt: meals.dinnerUpdatedAt,
            })
            .from(meals)
            .where(
              and(
                eq(meals.messId, op.messId),
                eq(meals.userId, op.targetUserId),
                eq(meals.date, op.date)
              )
            )
            .limit(1);

          const existingUpdatedAt =
            op.mealType === "lunch"
              ? existing?.lunchUpdatedAt
              : existing?.dinnerUpdatedAt;

          if (
            existingUpdatedAt &&
            offlineDate.getTime() < existingUpdatedAt.getTime()
          ) {
            return { status: "conflict_skipped" as const };
          }

          const prevCount =
            op.mealType === "lunch"
              ? (existing?.lunchCount ?? 0)
              : (existing?.dinnerCount ?? 0);

          const [upserted] = await tx
            .insert(meals)
            .values(
              op.mealType === "lunch"
                ? {
                    messId: op.messId,
                    userId: op.targetUserId,
                    date: op.date,
                    lunchCount: op.count,
                    dinnerCount: existing?.dinnerCount ?? 0,
                    lunchUpdatedAt: offlineDate,
                  }
                : {
                    messId: op.messId,
                    userId: op.targetUserId,
                    date: op.date,
                    lunchCount: existing?.lunchCount ?? 0,
                    dinnerCount: op.count,
                    dinnerUpdatedAt: offlineDate,
                  }
            )
            .onConflictDoUpdate({
              target: [meals.messId, meals.userId, meals.date],
              set:
                op.mealType === "lunch"
                  ? { lunchCount: op.count, lunchUpdatedAt: offlineDate }
                  : { dinnerCount: op.count, dinnerUpdatedAt: offlineDate },
            })
            .returning({ id: meals.id });

          await recordAuditLog(tx, {
            messId: op.messId,
            actorUserId: user.id,
            action: existing ? "UPDATE" : "CREATE",
            targetTable: "meals",
            targetId: upserted.id,
            oldData: {
              targetUserId: op.targetUserId,
              targetName: targetMember.name,
              date: op.date,
              mealType: op.mealType,
              count: prevCount,
            },
            newData: {
              targetUserId: op.targetUserId,
              targetName: targetMember.name,
              date: op.date,
              mealType: op.mealType,
              count: op.count,
            },
            reason: op.reason,
            offlineCreatedAt: offlineDate,
          });

          if (membership.role !== "manager") {
            const managers = await tx
              .select({ userId: messMembers.userId })
              .from(messMembers)
              .where(
                and(
                  eq(messMembers.messId, op.messId),
                  eq(messMembers.role, "manager"),
                  eq(messMembers.status, "active")
                )
              );
            if (managers.length > 0) {
              const mealLabel = op.mealType === "lunch" ? "Lunch" : "Dinner";
              const msg = `${user.name} edited ${mealLabel} (${formatDhakaDateShort(op.date)}) from ${prevCount} to ${op.count}. Reason: ${op.reason}`;
              await tx.insert(notifications).values(
                managers.map((m) => ({
                  messId: op.messId,
                  recipientUserId: m.userId,
                  actorUserId: user.id,
                  type: "meal_edit",
                  message: msg,
                }))
              );
              const mgrIds = managers.map((m) => m.userId);
              for (const mId of mgrIds) {
                tagsToInvalidate.add(messTags.alerts(op.messId, mId));
              }
              pushJobs.push({
                recipientIds: mgrIds,
                title: "Member meal edit synced",
                body: msg,
              });
            }
          }

          return { status: "applied" as const };
        });

        results.push({ clientId: item.clientId, ...res });
        if (res.status === "applied") {
          tagsToInvalidate.add(messTags.meals(op.messId));
          tagsToInvalidate.add(messTags.history(op.messId));
        }
      } else if (op.type === "shopping_add") {
        const cleanQty = op.quantity?.trim() || null;
        const res = await db.transaction(async (tx) => {
          const isOpen = await ensureOpenMonth(tx, op.messId, currentMonth);
          if (!isOpen) {
            return { status: "rejected" as const, error: "Month is closed." };
          }

          const [inserted] = await tx
            .insert(shoppingList)
            .values({
              id: op.itemId,
              messId: op.messId,
              itemName: op.itemName,
              quantity: cleanQty,
              addedBy: user.id,
            })
            .onConflictDoNothing({ target: shoppingList.id })
            .returning({ id: shoppingList.id });

          if (!inserted) {
            return { status: "duplicate" as const };
          }

          await recordAuditLog(tx, {
            messId: op.messId,
            actorUserId: user.id,
            action: "CREATE",
            targetTable: "shopping_list",
            targetId: inserted.id,
            newData: { itemName: op.itemName, quantity: cleanQty },
            reason: "Added item to shopping list (offline sync)",
            offlineCreatedAt: offlineDate,
          });

          return { status: "applied" as const };
        });

        results.push({ clientId: item.clientId, ...res });
        if (res.status === "applied") {
          tagsToInvalidate.add(messTags.bazar(op.messId));
          tagsToInvalidate.add(messTags.history(op.messId));
        }
      } else if (op.type === "shopping_toggle") {
        const res = await db.transaction(async (tx) => {
          const isOpen = await ensureOpenMonth(tx, op.messId, currentMonth);
          if (!isOpen) {
            return { status: "rejected" as const, error: "Month is closed." };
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
                eq(shoppingList.id, op.itemId),
                eq(shoppingList.messId, op.messId),
                isNull(shoppingList.archivedAt)
              )
            )
            .limit(1);

          if (!existing) {
            return {
              status: "rejected" as const,
              error: "Shopping item not found.",
            };
          }

          await tx
            .update(shoppingList)
            .set({ isBought: op.nextBought })
            .where(eq(shoppingList.id, existing.id));

          await recordAuditLog(tx, {
            messId: op.messId,
            actorUserId: user.id,
            action: "UPDATE",
            targetTable: "shopping_list",
            targetId: existing.id,
            oldData: {
              itemName: existing.itemName,
              isBought: existing.isBought,
            },
            newData: { itemName: existing.itemName, isBought: op.nextBought },
            reason: op.nextBought
              ? "Marked item as bought (offline sync)"
              : "Unmarked item (offline sync)",
            offlineCreatedAt: offlineDate,
          });

          return { status: "applied" as const };
        });

        results.push({ clientId: item.clientId, ...res });
        if (res.status === "applied") {
          tagsToInvalidate.add(messTags.bazar(op.messId));
          tagsToInvalidate.add(messTags.history(op.messId));
        }
      } else if (op.type === "bazar_expense_add") {
        const amountPaisa = parseBdtToPaisa(op.amount);
        if (amountPaisa === null || amountPaisa < 1) {
          results.push({
            clientId: item.clientId,
            status: "rejected",
            error: "Invalid BDT amount.",
          });
          continue;
        }

        const cleanNotes = op.notes?.trim() || null;
        const res = await db.transaction(async (tx) => {
          const isOpen = await ensureOpenMonth(
            tx,
            op.messId,
            op.date.slice(0, 7)
          );
          if (!isOpen) {
            return { status: "rejected" as const, error: "Month is closed." };
          }

          const [payer] = await tx
            .select({ userId: users.id, name: users.name })
            .from(messMembers)
            .innerJoin(users, eq(messMembers.userId, users.id))
            .where(
              and(
                eq(messMembers.messId, op.messId),
                eq(messMembers.userId, op.paidByUserId)
              )
            )
            .limit(1);

          if (!payer) {
            return {
              status: "rejected" as const,
              error: "Selected shopper not in mess.",
            };
          }

          const [inserted] = await tx
            .insert(bazarExpenses)
            .values({
              id: op.expenseId,
              messId: op.messId,
              paidByUserId: payer.userId,
              paidFrom: op.paidFrom,
              date: op.date,
              amount: amountPaisa,
              notes: cleanNotes,
            })
            .onConflictDoNothing({ target: bazarExpenses.id })
            .returning({ id: bazarExpenses.id });

          if (!inserted) {
            return { status: "duplicate" as const };
          }

          await recordAuditLog(tx, {
            messId: op.messId,
            actorUserId: user.id,
            action: "CREATE",
            targetTable: "bazar_expenses",
            targetId: inserted.id,
            newData: {
              date: op.date,
              amountPaisa,
              paidByName: payer.name,
              paidFrom: op.paidFrom,
              notes: cleanNotes,
            },
            reason: cleanNotes ?? "Logged bazar expense (offline sync)",
            offlineCreatedAt: offlineDate,
          });

          return { status: "applied" as const };
        });

        results.push({ clientId: item.clientId, ...res });
        if (res.status === "applied") {
          tagsToInvalidate.add(messTags.bazar(op.messId));
          tagsToInvalidate.add(messTags.money(op.messId));
          tagsToInvalidate.add(messTags.history(op.messId));
        }
      } else if (op.type === "deposit_add") {
        const amountPaisa = parseBdtToPaisa(op.amount);
        if (amountPaisa === null || amountPaisa < 1) {
          results.push({
            clientId: item.clientId,
            status: "rejected",
            error: "Invalid BDT amount.",
          });
          continue;
        }

        const cleanNote = op.note?.trim() || null;
        const res = await db.transaction(async (tx) => {
          const isOpen = await ensureOpenMonth(
            tx,
            op.messId,
            op.date.slice(0, 7)
          );
          if (!isOpen) {
            return { status: "rejected" as const, error: "Month is closed." };
          }

          const [member] = await tx
            .select({ userId: users.id, name: users.name })
            .from(messMembers)
            .innerJoin(users, eq(messMembers.userId, users.id))
            .where(
              and(
                eq(messMembers.messId, op.messId),
                eq(messMembers.userId, op.userId)
              )
            )
            .limit(1);

          if (!member) {
            return {
              status: "rejected" as const,
              error: "Member not in mess.",
            };
          }

          const [inserted] = await tx
            .insert(deposits)
            .values({
              id: op.depositId,
              messId: op.messId,
              userId: member.userId,
              amount: amountPaisa,
              date: op.date,
              note: cleanNote,
              createdBy: user.id,
            })
            .onConflictDoNothing({ target: deposits.id })
            .returning({ id: deposits.id });

          if (!inserted) {
            return { status: "duplicate" as const };
          }

          await recordAuditLog(tx, {
            messId: op.messId,
            actorUserId: user.id,
            action: "CREATE",
            targetTable: "deposits",
            targetId: inserted.id,
            newData: {
              memberName: member.name,
              amountPaisa,
              date: op.date,
              note: cleanNote,
            },
            reason: cleanNote ?? "Recorded cash deposit (offline sync)",
            offlineCreatedAt: offlineDate,
          });

          return { status: "applied" as const };
        });

        results.push({ clientId: item.clientId, ...res });
        if (res.status === "applied") {
          tagsToInvalidate.add(messTags.money(op.messId));
          tagsToInvalidate.add(messTags.history(op.messId));
        }
      }
    } catch (err) {
      results.push({
        clientId: item.clientId,
        status: "rejected",
        error: err instanceof Error ? err.message : "Sync failed.",
      });
    }
  }

  for (const tag of tagsToInvalidate) {
    revalidateTag(tag, { expire: 0 });
  }

  for (const job of pushJobs) {
    after(() =>
      sendPushToUsers(job.recipientIds, {
        title: job.title,
        body: job.body,
        url: "/history",
      })
    );
  }

  return NextResponse.json({ ok: true, results });
}
