"use server";

import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { recordAuditLog } from "@/db/audit";
import { users } from "@/db/schema";
import { requireActionManager } from "@/lib/auth";
import { normalizeBdPhone } from "@/lib/phone";

const INVITE_TTL_MS = 48 * 60 * 60 * 1000;

export type CreateInviteState = {
  error?: string;
  created?: {
    id: string;
    name: string;
    phone: string;
    inviteToken: string;
  };
} | null;

const CreateMemberSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(60, "Name is too long."),
  phone: z.string().trim().min(1, "Phone number is required."),
});

const MemberIdSchema = z.object({
  userId: z.string().uuid("Invalid member ID."),
});

const SetStatusSchema = z.object({
  userId: z.string().uuid("Invalid member ID."),
  nextStatus: z.enum(["active", "inactive"]),
});

export async function createMemberInviteAction(
  _prevState: CreateInviteState,
  formData: FormData
): Promise<CreateInviteState> {
  const manager = await requireActionManager();

  const parsed = CreateMemberSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const canonicalPhone = normalizeBdPhone(parsed.data.phone);
  if (!canonicalPhone) {
    return { error: "Enter a valid Bangladesh phone number (e.g. 01712345678)." };
  }

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.phone, canonicalPhone))
    .limit(1);

  if (existing) {
    return { error: "A member with this phone number already exists." };
  }

  const inviteToken = randomBytes(24).toString("hex");
  const inviteExpiresAt = new Date(Date.now() + INVITE_TTL_MS);

  const created = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(users)
      .values({
        name: parsed.data.name,
        phone: canonicalPhone,
        role: "member",
        status: "pending",
        lunch: true,
        dinner: true,
        inviteToken,
        inviteExpiresAt,
      })
      .returning({
        id: users.id,
        name: users.name,
        phone: users.phone,
      });

    await recordAuditLog(tx, {
      actorUserId: manager.id,
      action: "CREATE",
      targetTable: "users",
      targetId: inserted.id,
      newData: {
        name: inserted.name,
        phone: inserted.phone,
        role: "member",
        status: "pending",
      },
      reason: "Manager invited new member",
    });

    return inserted;
  });

  revalidatePath("/members");

  return {
    created: {
      id: created.id,
      name: created.name,
      phone: created.phone,
      inviteToken,
    },
  };
}

export async function issueMemberInviteAction(
  formData: FormData
): Promise<void> {
  const manager = await requireActionManager();

  const parsed = MemberIdSchema.safeParse({
    userId: formData.get("userId"),
  });
  if (!parsed.success) {
    throw new Error("Invalid member ID");
  }

  const inviteToken = randomBytes(24).toString("hex");
  const inviteExpiresAt = new Date(Date.now() + INVITE_TTL_MS);

  await db.transaction(async (tx) => {
    const [target] = await tx
      .select({
        id: users.id,
        status: users.status,
        tokenVersion: users.tokenVersion,
      })
      .from(users)
      .where(eq(users.id, parsed.data.userId))
      .limit(1);

    if (!target || target.status === "inactive") {
      throw new Error("Cannot issue invite for inactive or missing member");
    }

    await tx
      .update(users)
      .set({
        inviteToken,
        inviteExpiresAt,
        tokenVersion: target.tokenVersion + 1,
      })
      .where(eq(users.id, target.id));

    await recordAuditLog(tx, {
      actorUserId: manager.id,
      action: "UPDATE",
      targetTable: "users",
      targetId: target.id,
      oldData: { status: target.status },
      newData: { inviteReissued: true },
      reason:
        target.status === "pending"
          ? "Manager re-issued invite link"
          : "Manager initiated password reset",
    });
  });

  revalidatePath("/members");
}

export async function setMemberStatusAction(formData: FormData): Promise<void> {
  const manager = await requireActionManager();

  const parsed = SetStatusSchema.safeParse({
    userId: formData.get("userId"),
    nextStatus: formData.get("nextStatus"),
  });
  if (!parsed.success) {
    throw new Error("Invalid request");
  }

  if (
    parsed.data.userId === manager.id &&
    parsed.data.nextStatus === "inactive"
  ) {
    throw new Error("Manager cannot deactivate themselves");
  }

  await db.transaction(async (tx) => {
    const [target] = await tx
      .select({
        id: users.id,
        status: users.status,
        tokenVersion: users.tokenVersion,
      })
      .from(users)
      .where(eq(users.id, parsed.data.userId))
      .limit(1);

    if (!target) {
      throw new Error("Member not found");
    }

    await tx
      .update(users)
      .set({
        status: parsed.data.nextStatus,
        tokenVersion: target.tokenVersion + 1,
        inviteToken: null,
        inviteExpiresAt: null,
      })
      .where(eq(users.id, target.id));

    await recordAuditLog(tx, {
      actorUserId: manager.id,
      action: "UPDATE",
      targetTable: "users",
      targetId: target.id,
      oldData: { status: target.status },
      newData: { status: parsed.data.nextStatus },
      reason:
        parsed.data.nextStatus === "inactive"
          ? "Manager deactivated member"
          : "Manager reactivated member",
    });
  });

  revalidatePath("/members");
}
