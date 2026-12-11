"use server";

import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq, isNull, ne } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { recordAuditLog } from "@/db/audit";
import { messMembers, messes, notifications, users } from "@/db/schema";
import { requireActionMessManager } from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { normalizeBdPhone } from "@/lib/phone";
import { sendPushToUsers } from "@/lib/push";

const INVITE_TTL_MS = 48 * 60 * 60 * 1000;

export type CreateInviteState = {
  error?: string;
  created?: {
    memberId: string;
    name: string;
    phone: string;
    messName: string;
    inviteToken: string;
    isExistingUser: boolean;
  };
} | null;

const CreateMemberSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(60, "Name is too long."),
  phone: z.string().trim().min(1, "Phone number is required."),
});

const MemberActionSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  memberId: z.string().uuid("Invalid member ID."),
});

const SetStatusSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  memberId: z.string().uuid("Invalid member ID."),
  nextStatus: z.enum(["active", "inactive"]),
});

export async function createMemberInviteAction(
  _prevState: CreateInviteState,
  formData: FormData
): Promise<CreateInviteState> {
  const parsed = CreateMemberSchema.safeParse({
    messId: formData.get("messId"),
    name: formData.get("name"),
    phone: formData.get("phone"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { user: manager } = await requireActionMessManager(parsed.data.messId);

  const canonicalPhone = normalizeBdPhone(parsed.data.phone);
  if (!canonicalPhone) {
    return {
      error: "Enter a valid Bangladesh phone number (e.g. 01712345678).",
    };
  }

  const inviteToken = randomBytes(24).toString("hex");
  const inviteExpiresAt = new Date(Date.now() + INVITE_TTL_MS);

  const result = await db.transaction(async (tx) => {
    const [messRow] = await tx
      .select({ name: messes.name })
      .from(messes)
      .where(eq(messes.id, parsed.data.messId))
      .limit(1);

    if (!messRow) {
      return { error: "Mess not found." as const };
    }

    let [targetUser] = await tx
      .select({
        id: users.id,
        name: users.name,
        phone: users.phone,
        status: users.status,
      })
      .from(users)
      .where(eq(users.phone, canonicalPhone))
      .limit(1);

    let isExistingUser = false;

    if (!targetUser) {
      [targetUser] = await tx
        .insert(users)
        .values({
          name: parsed.data.name,
          phone: canonicalPhone,
          status: "pending",
        })
        .returning({
          id: users.id,
          name: users.name,
          phone: users.phone,
          status: users.status,
        });
    } else {
      isExistingUser = targetUser.status === "active";

      const [otherMembership] = await tx
        .select({ id: messMembers.id })
        .from(messMembers)
        .where(
          and(
            eq(messMembers.userId, targetUser.id),
            ne(messMembers.messId, parsed.data.messId),
            ne(messMembers.status, "inactive")
          )
        )
        .limit(1);

      if (otherMembership) {
        return {
          error: "This phone number already belongs to another mess." as const,
        };
      }
    }

    const [existingMembership] = await tx
      .select({
        id: messMembers.id,
        status: messMembers.status,
        inviteToken: messMembers.inviteToken,
      })
      .from(messMembers)
      .where(
        and(
          eq(messMembers.messId, parsed.data.messId),
          eq(messMembers.userId, targetUser.id)
        )
      )
      .limit(1);

    if (
      existingMembership?.status === "active" &&
      existingMembership.inviteToken === null &&
      targetUser.status === "active"
    ) {
      return {
        error: "This phone is already an active member of this mess." as const,
      };
    }

    let memberId: string;

    if (existingMembership) {
      await tx
        .update(messMembers)
        .set({
          status: "active",
          inviteToken,
          inviteExpiresAt,
        })
        .where(eq(messMembers.id, existingMembership.id));
      memberId = existingMembership.id;

      await recordAuditLog(tx, {
        messId: parsed.data.messId,
        actorUserId: manager.id,
        action: "UPDATE",
        targetTable: "mess_members",
        targetId: memberId,
        oldData: { status: existingMembership.status },
        newData: { status: "active", inviteReissued: true },
        reason: "Manager re-invited member to mess",
      });
    } else {
      const [insertedMember] = await tx
        .insert(messMembers)
        .values({
          messId: parsed.data.messId,
          userId: targetUser.id,
          role: "member",
          status: "active",
          lunch: true,
          dinner: true,
          inviteToken,
          inviteExpiresAt,
        })
        .returning({ id: messMembers.id });
      memberId = insertedMember.id;

      await recordAuditLog(tx, {
        messId: parsed.data.messId,
        actorUserId: manager.id,
        action: "CREATE",
        targetTable: "mess_members",
        targetId: memberId,
        newData: {
          name: targetUser.name,
          phone: targetUser.phone,
          role: "member",
          status: "active",
          invited: true,
        },
        reason: "Manager invited member to mess",
      });
    }

    return {
      created: {
        memberId,
        name: targetUser.name,
        phone: targetUser.phone,
        messName: messRow.name,
        inviteToken,
        isExistingUser,
      },
    };
  });

  if ("error" in result) {
    return { error: result.error };
  }

  updateTag(messTags.members(parsed.data.messId));
  updateTag(messTags.meals(parsed.data.messId));
  updateTag(messTags.bazar(parsed.data.messId));
  updateTag(messTags.money(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
  return { created: result.created };
}

export async function reissueInviteAction(formData: FormData): Promise<void> {
  const parsed = MemberActionSchema.safeParse({
    messId: formData.get("messId"),
    memberId: formData.get("memberId"),
  });
  if (!parsed.success) {
    throw new Error("Invalid request");
  }

  const { user: manager } = await requireActionMessManager(parsed.data.messId);

  const inviteToken = randomBytes(24).toString("hex");
  const inviteExpiresAt = new Date(Date.now() + INVITE_TTL_MS);

  await db.transaction(async (tx) => {
    const [target] = await tx
      .select({
        id: messMembers.id,
        status: messMembers.status,
        inviteToken: messMembers.inviteToken,
        userStatus: users.status,
      })
      .from(messMembers)
      .innerJoin(users, eq(messMembers.userId, users.id))
      .where(
        and(
          eq(messMembers.id, parsed.data.memberId),
          eq(messMembers.messId, parsed.data.messId),
          ne(messMembers.status, "inactive")
        )
      )
      .limit(1);

    if (
      !target ||
      (target.userStatus !== "pending" &&
        target.inviteToken === null &&
        target.status !== "pending")
    ) {
      throw new Error("This member has already accepted their invite.");
    }

    await tx
      .update(messMembers)
      .set({
        status: "active",
        inviteToken,
        inviteExpiresAt,
      })
      .where(eq(messMembers.id, target.id));

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: manager.id,
      action: "UPDATE",
      targetTable: "mess_members",
      targetId: target.id,
      oldData: { status: target.status },
      newData: { inviteReissued: true },
      reason: "Manager re-issued pending invite link",
    });
  });

  updateTag(messTags.members(parsed.data.messId));
  updateTag(messTags.meals(parsed.data.messId));
  updateTag(messTags.bazar(parsed.data.messId));
  updateTag(messTags.money(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
}

export async function setMemberStatusAction(formData: FormData): Promise<void> {
  const parsed = SetStatusSchema.safeParse({
    messId: formData.get("messId"),
    memberId: formData.get("memberId"),
    nextStatus: formData.get("nextStatus"),
  });
  if (!parsed.success) {
    throw new Error("Invalid request");
  }

  const { user: manager } = await requireActionMessManager(parsed.data.messId);

  await db.transaction(async (tx) => {
    const [target] = await tx
      .select({
        id: messMembers.id,
        userId: messMembers.userId,
        status: messMembers.status,
      })
      .from(messMembers)
      .where(
        and(
          eq(messMembers.id, parsed.data.memberId),
          eq(messMembers.messId, parsed.data.messId)
        )
      )
      .limit(1);

    if (!target) {
      throw new Error("Member not found in this mess");
    }

    if (
      target.userId === manager.id &&
      parsed.data.nextStatus === "inactive"
    ) {
      throw new Error("Manager cannot deactivate themselves");
    }

    if (parsed.data.nextStatus === "active") {
      const [otherMembership] = await tx
        .select({ id: messMembers.id })
        .from(messMembers)
        .where(
          and(
            eq(messMembers.userId, target.userId),
            ne(messMembers.messId, parsed.data.messId),
            ne(messMembers.status, "inactive")
          )
        )
        .limit(1);

      if (otherMembership) {
        throw new Error("This member already belongs to another mess.");
      }
    }

    await tx
      .update(messMembers)
      .set({
        status: parsed.data.nextStatus,
        inviteToken: null,
        inviteExpiresAt: null,
      })
      .where(eq(messMembers.id, target.id));

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: manager.id,
      action: "UPDATE",
      targetTable: "mess_members",
      targetId: target.id,
      oldData: { status: target.status },
      newData: { status: parsed.data.nextStatus },
      reason:
        parsed.data.nextStatus === "inactive"
          ? "Manager deactivated member in mess"
          : "Manager reactivated member in mess",
    });
  });

  updateTag(messTags.members(parsed.data.messId));
  updateTag(messTags.meals(parsed.data.messId));
  updateTag(messTags.bazar(parsed.data.messId));
  updateTag(messTags.money(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
}

export type TransferManagerState = {
  ok?: boolean;
  message?: string;
  error?: string;
} | null;

const TransferManagerSchema = z.object({
  messId: z.string().uuid("Invalid mess ID."),
  targetUserId: z.string().uuid("Invalid member ID."),
  password: z.string().min(1, "Enter your password to transfer Manager role."),
  reason: z.string().trim().max(200, "Reason is too long.").optional(),
});

export async function transferManagerRoleAction(
  _prevState: TransferManagerState,
  formData: FormData
): Promise<TransferManagerState> {
  const parsed = TransferManagerSchema.safeParse({
    messId: formData.get("messId"),
    targetUserId: formData.get("targetUserId"),
    password: formData.get("password"),
    reason:
      typeof formData.get("reason") === "string"
        ? formData.get("reason")
        : undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { user: currentManager, membership: managerMembership } =
    await requireActionMessManager(parsed.data.messId);

  if (parsed.data.targetUserId === currentManager.id) {
    return { error: "You are already the Manager." };
  }

  const [managerRow] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, currentManager.id))
    .limit(1);

  if (!managerRow?.passwordHash) {
    return { error: "Account password is not set." };
  }

  const passwordValid = await bcrypt.compare(
    parsed.data.password,
    managerRow.passwordHash
  );
  if (!passwordValid) {
    return { error: "Incorrect password." };
  }

  const cleanReason = parsed.data.reason?.trim() || null;

  const txResult = await db.transaction(async (tx) => {
    const [target] = await tx
      .select({
        memberId: messMembers.id,
        userId: users.id,
        name: users.name,
      })
      .from(messMembers)
      .innerJoin(users, eq(messMembers.userId, users.id))
      .where(
        and(
          eq(messMembers.messId, parsed.data.messId),
          eq(messMembers.userId, parsed.data.targetUserId),
          eq(messMembers.status, "active"),
          eq(users.status, "active"),
          isNull(messMembers.inviteToken),
          eq(messMembers.role, "member")
        )
      )
      .limit(1);

    if (!target) {
      return { error: "Select an active member of this mess." as const };
    }

    await tx
      .update(messMembers)
      .set({ role: "member" })
      .where(
        and(
          eq(messMembers.id, managerMembership.id),
          eq(messMembers.messId, parsed.data.messId)
        )
      );

    await tx
      .update(messMembers)
      .set({ role: "manager" })
      .where(
        and(
          eq(messMembers.id, target.memberId),
          eq(messMembers.messId, parsed.data.messId)
        )
      );

    const alertMessage = `${currentManager.name} transferred the Manager role to you.`;
    await tx.insert(notifications).values({
      messId: parsed.data.messId,
      recipientUserId: target.userId,
      actorUserId: currentManager.id,
      type: "role_transfer",
      message: alertMessage,
    });

    await recordAuditLog(tx, {
      messId: parsed.data.messId,
      actorUserId: currentManager.id,
      action: "UPDATE",
      targetTable: "mess_members",
      targetId: target.memberId,
      oldData: {
        previousManager: currentManager.name,
        targetName: target.name,
        role: "member",
      },
      newData: {
        newManager: target.name,
        previousManager: currentManager.name,
        role: "manager",
      },
      reason: cleanReason ?? "Transferred Manager role",
    });

    return {
      ok: true as const,
      targetUserId: target.userId,
      targetName: target.name,
      alertMessage,
    };
  });

  if ("error" in txResult) {
    return { error: txResult.error };
  }

  after(() =>
    sendPushToUsers([txResult.targetUserId], {
      title: "You are now Manager",
      body: txResult.alertMessage,
      url: "/history",
    })
  );

  updateTag(messTags.members(parsed.data.messId));
  updateTag(messTags.history(parsed.data.messId));
  updateTag(messTags.alerts(parsed.data.messId, txResult.targetUserId));
  revalidatePath("/", "layout");

  return {
    ok: true,
    message: `Transferred Manager role to ${txResult.targetName}.`,
  };
}
