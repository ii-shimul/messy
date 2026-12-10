"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { recordAuditLog } from "@/db/audit";
import { messMembers, messes, months } from "@/db/schema";
import { requireActionMessMember, requireActionUser } from "@/lib/auth";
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

  const createdMess = await db.transaction(async (tx) => {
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

    return insertedMess;
  });

  await setActiveMessCookie(createdMess.id);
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
