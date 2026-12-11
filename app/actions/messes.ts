"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { recordAuditLog } from "@/db/audit";
import { messMembers, messes, months } from "@/db/schema";
import {
  requireActionMessManager,
  requireActionMessMember,
  requireActionUser,
} from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { setActiveMessCookie } from "@/lib/session";
import { getDhakaMonth } from "@/lib/time";

export type CreateMessState = {
  error?: string;
} | null;

const CreateMessSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Mess name must be at least 2 characters.")
    .max(60, "Mess name is too long."),
});

const SwitchMessSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
});

const UpdateMessSettingsSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  allowMemberMealToggle: z.enum(["true", "false"]),
});

export async function createMessAction(
  _prevState: CreateMessState,
  formData: FormData
): Promise<CreateMessState> {
  const user = await requireActionUser();

  const parsed = CreateMessSchema.safeParse({
    name: formData.get("name"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const currentMonth = getDhakaMonth();

  const result = await db.transaction(async (tx) => {
    const [existingMembership] = await tx
      .select({ id: messMembers.id })
      .from(messMembers)
      .where(
        and(
          eq(messMembers.userId, user.id),
          eq(messMembers.status, "active"),
          isNull(messMembers.inviteToken)
        )
      )
      .limit(1);

    if (existingMembership) {
      return {
        error:
          "You already belong to a mess. Each account can only belong to one mess." as const,
      };
    }

    const [insertedMess] = await tx
      .insert(messes)
      .values({
        name: parsed.data.name,
        createdBy: user.id,
      })
      .returning({ id: messes.id, name: messes.name });

    await tx.insert(messMembers).values({
      messId: insertedMess.id,
      userId: user.id,
      role: "manager",
      status: "active",
      lunch: true,
      dinner: true,
    });

    await tx.insert(months).values({
      messId: insertedMess.id,
      month: currentMonth,
      status: "open",
    });

    await recordAuditLog(tx, {
      messId: insertedMess.id,
      actorUserId: user.id,
      action: "CREATE",
      targetTable: "messes",
      targetId: insertedMess.id,
      newData: { name: insertedMess.name },
      reason: "Created new mess",
    });

    return { mess: insertedMess };
  });

  if ("error" in result) {
    return { error: result.error };
  }

  await setActiveMessCookie(result.mess.id);
  revalidatePath("/messes");
  revalidatePath("/", "layout");
  redirect("/");
}

export async function switchMessAction(formData: FormData): Promise<void> {
  const parsed = SwitchMessSchema.safeParse({
    messId: formData.get("messId"),
  });
  if (!parsed.success) {
    throw new Error("Invalid mess ID");
  }

  await requireActionMessMember(parsed.data.messId);
  await setActiveMessCookie(parsed.data.messId);
  revalidatePath("/", "layout");
  redirect("/");
}

export async function updateMessSettingsAction(
  formData: FormData
): Promise<void> {
  const parsed = UpdateMessSettingsSchema.safeParse({
    messId: formData.get("messId"),
    allowMemberMealToggle: formData.get("allowMemberMealToggle"),
  });
  if (!parsed.success) {
    throw new Error("Invalid mess setting request");
  }

  const { user } = await requireActionMessManager(parsed.data.messId);
  const nextValue = parsed.data.allowMemberMealToggle === "true";

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ allowMemberMealToggle: messes.allowMemberMealToggle })
      .from(messes)
      .where(eq(messes.id, parsed.data.messId))
      .limit(1);

    if (!existing) {
      throw new Error("Mess not found.");
    }

    await tx
      .update(messes)
      .set({ allowMemberMealToggle: nextValue })
      .where(eq(messes.id, parsed.data.messId));

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: user.id,
      action: "UPDATE",
      targetTable: "messes",
      targetId: parsed.data.messId,
      oldData: { allowMemberMealToggle: existing.allowMemberMealToggle },
      newData: { allowMemberMealToggle: nextValue },
      reason: nextValue
        ? "Enabled member meal toggles"
        : "Disabled member meal toggles",
    });
  });

  updateTag(messTags.members(parsed.data.messId));
  updateTag(messTags.meals(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
  revalidatePath("/", "layout");
}
