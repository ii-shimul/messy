"use server";

import bcrypt from "bcryptjs";
import { and, eq, gt, isNull, ne } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { recordAuditLog } from "@/db/audit";
import { messMembers, messes, months, users } from "@/db/schema";
import { getUserActiveMesses } from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { normalizeBdPhone } from "@/lib/phone";
import {
  clearActiveMessCookie,
  clearSessionCookie,
  readSessionCookie,
  setActiveMessCookie,
  setSessionCookie,
} from "@/lib/session";
import { getDhakaMonth } from "@/lib/time";

export type AuthFormState = {
  error?: string;
} | null;

const SignupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters.")
      .max(60, "Name is too long."),
    phone: z.string().trim().min(1, "Phone number is required."),
    messName: z
      .string()
      .trim()
      .min(2, "Mess name must be at least 2 characters.")
      .max(60, "Mess name is too long."),
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

const LoginSchema = z.object({
  phone: z.string().trim().min(1, "Phone number is required."),
  password: z.string().min(1, "Password is required."),
});

const AcceptInviteBaseSchema = z.object({
  token: z.string().trim().min(16, "Invalid invite link."),
  password: z.string().optional(),
  confirmPassword: z.string().optional(),
});

export async function signupAction(
  _prevState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = SignupSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone"),
    messName: formData.get("messName"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const canonicalPhone = normalizeBdPhone(parsed.data.phone);
  if (!canonicalPhone) {
    return {
      error: "Enter a valid Bangladesh phone number (e.g. 01712345678).",
    };
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const currentMonth = getDhakaMonth();

  const result = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: users.id,
        status: users.status,
        tokenVersion: users.tokenVersion,
      })
      .from(users)
      .where(eq(users.phone, canonicalPhone))
      .limit(1);

    if (existing?.status === "active") {
      return { conflict: true as const };
    }

    let userId: string;
    let tokenVersion: number;

    if (existing) {
      tokenVersion = existing.tokenVersion + 1;
      await tx
        .update(users)
        .set({
          name: parsed.data.name,
          passwordHash,
          status: "active",
          tokenVersion,
        })
        .where(eq(users.id, existing.id));
      userId = existing.id;
    } else {
      const [insertedUser] = await tx
        .insert(users)
        .values({
          name: parsed.data.name,
          phone: canonicalPhone,
          passwordHash,
          status: "active",
        })
        .returning({ id: users.id, tokenVersion: users.tokenVersion });
      userId = insertedUser.id;
      tokenVersion = insertedUser.tokenVersion;
    }

    const [createdMess] = await tx
      .insert(messes)
      .values({
        name: parsed.data.messName,
        createdBy: userId,
      })
      .returning({ id: messes.id, name: messes.name });

    await tx.insert(messMembers).values({
      messId: createdMess.id,
      userId,
      role: "manager",
      status: "active",
      lunch: true,
      dinner: true,
    });

    await tx.insert(months).values({
      messId: createdMess.id,
      month: currentMonth,
      status: "open",
    });

    await recordAuditLog(tx, {
      messId: createdMess.id,
      actorUserId: userId,
      action: "CREATE",
      targetTable: "messes",
      targetId: createdMess.id,
      newData: {
        messName: createdMess.name,
        managerName: parsed.data.name,
        phone: canonicalPhone,
      },
      reason: "User signed up and created mess",
    });

    return {
      conflict: false as const,
      userId,
      tokenVersion,
      messId: createdMess.id,
    };
  });

  if (result.conflict) {
    return { error: "Phone number already registered. Please sign in." };
  }

  await setSessionCookie(result.userId, result.tokenVersion);
  await setActiveMessCookie(result.messId);
  redirect("/");
}

export async function loginAction(
  _prevState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = LoginSchema.safeParse({
    phone: formData.get("phone"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const canonicalPhone = normalizeBdPhone(parsed.data.phone);
  if (!canonicalPhone) {
    return {
      error: "Enter a valid Bangladesh phone number (e.g. 01712345678).",
    };
  }

  const [user] = await db
    .select({
      id: users.id,
      passwordHash: users.passwordHash,
      status: users.status,
      tokenVersion: users.tokenVersion,
    })
    .from(users)
    .where(eq(users.phone, canonicalPhone))
    .limit(1);

  if (!user) {
    return { error: "Invalid phone number or password." };
  }

  if (user.status === "pending" || !user.passwordHash) {
    return {
      error: "Account not activated yet. Open your WhatsApp invite link or sign up.",
    };
  }

  const passwordValid = await bcrypt.compare(
    parsed.data.password,
    user.passwordHash
  );
  if (!passwordValid) {
    return { error: "Invalid phone number or password." };
  }

  const activeMesses = await getUserActiveMesses(user.id);
  await setSessionCookie(user.id, user.tokenVersion);

  if (activeMesses.length > 0) {
    await setActiveMessCookie(activeMesses[0].messId);
    redirect("/");
  }

  await clearActiveMessCookie();
  redirect("/messes");
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  await clearActiveMessCookie();
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function acceptInviteAction(
  _prevState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = AcceptInviteBaseSchema.safeParse({
    token: formData.get("token"),
    password:
      typeof formData.get("password") === "string"
        ? formData.get("password")
        : undefined,
    confirmPassword:
      typeof formData.get("confirmPassword") === "string"
        ? formData.get("confirmPassword")
        : undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const now = new Date();
  const [inviteRow] = await db
    .select({
      memberId: messMembers.id,
      messId: messMembers.messId,
      userId: messMembers.userId,
      memberStatus: messMembers.status,
      userPasswordHash: users.passwordHash,
      userStatus: users.status,
      tokenVersion: users.tokenVersion,
    })
    .from(messMembers)
    .innerJoin(users, eq(messMembers.userId, users.id))
    .where(
      and(
        eq(messMembers.inviteToken, parsed.data.token),
        gt(messMembers.inviteExpiresAt, now),
        ne(messMembers.status, "inactive")
      )
    )
    .limit(1);

  if (!inviteRow) {
    return { error: "This invite link is invalid or has expired." };
  }

  const [otherActiveMembership] = await db
    .select({ id: messMembers.id })
    .from(messMembers)
    .where(
      and(
        eq(messMembers.userId, inviteRow.userId),
        ne(messMembers.messId, inviteRow.messId),
        eq(messMembers.status, "active"),
        isNull(messMembers.inviteToken)
      )
    )
    .limit(1);

  if (otherActiveMembership) {
    return { error: "This account already belongs to another mess." };
  }

  if (!inviteRow.userPasswordHash) {
    const pw = parsed.data.password ?? "";
    const confirmPw = parsed.data.confirmPassword ?? "";
    if (pw.length < 8) {
      return { error: "Password must be at least 8 characters." };
    }
    if (pw !== confirmPw) {
      return { error: "Passwords do not match." };
    }

    const newHash = await bcrypt.hash(pw, 12);
    const nextTokenVersion = inviteRow.tokenVersion + 1;

    const ok = await db.transaction(async (tx) => {
      const [updatedMember] = await tx
        .update(messMembers)
        .set({
          status: "active",
          inviteToken: null,
          inviteExpiresAt: null,
        })
        .where(
          and(
            eq(messMembers.id, inviteRow.memberId),
            eq(messMembers.inviteToken, parsed.data.token),
            ne(messMembers.status, "inactive")
          )
        )
        .returning({ id: messMembers.id });

      if (!updatedMember) {
        return false;
      }

      await tx
        .update(users)
        .set({
          passwordHash: newHash,
          status: "active",
          tokenVersion: nextTokenVersion,
        })
        .where(eq(users.id, inviteRow.userId));

      await recordAuditLog(tx, {
        messId: inviteRow.messId,
        actorUserId: inviteRow.userId,
        action: "UPDATE",
        targetTable: "mess_members",
        targetId: inviteRow.memberId,
        oldData: { status: "pending" },
        newData: { status: "active", accountActivated: true },
        reason: "New user set password and joined mess",
      });

      return true;
    });

    if (!ok) {
      return { error: "This invite link has already been used." };
    }

    updateTag(messTags.members(inviteRow.messId));
    updateTag(messTags.meals(inviteRow.messId));
    updateTag(messTags.bazar(inviteRow.messId));
    updateTag(messTags.money(inviteRow.messId));
    updateTag(messTags.history(inviteRow.messId));
    await setSessionCookie(inviteRow.userId, nextTokenVersion);
    await setActiveMessCookie(inviteRow.messId);
    redirect("/");
  }

  const session = await readSessionCookie();
  const isAlreadySignedInAsInvitee =
    session !== null &&
    session.userId === inviteRow.userId &&
    session.tokenVersion === inviteRow.tokenVersion &&
    inviteRow.userStatus === "active";

  if (!isAlreadySignedInAsInvitee) {
    const pw = parsed.data.password ?? "";
    if (!pw) {
      return { error: "Enter your existing messy password to join this mess." };
    }
    const matches = await bcrypt.compare(pw, inviteRow.userPasswordHash);
    if (!matches) {
      return { error: "Incorrect password for this messy account." };
    }
  }

  const ok = await db.transaction(async (tx) => {
    const [updatedMember] = await tx
      .update(messMembers)
      .set({
        status: "active",
        inviteToken: null,
        inviteExpiresAt: null,
      })
      .where(
        and(
          eq(messMembers.id, inviteRow.memberId),
          eq(messMembers.inviteToken, parsed.data.token),
          ne(messMembers.status, "inactive")
        )
      )
      .returning({ id: messMembers.id });

    if (!updatedMember) {
      return false;
    }

    await recordAuditLog(tx, {
      messId: inviteRow.messId,
      actorUserId: inviteRow.userId,
      action: "UPDATE",
      targetTable: "mess_members",
      targetId: inviteRow.memberId,
      oldData: { status: "pending" },
      newData: { status: "active" },
      reason: "Existing user accepted mess invite",
    });

    return true;
  });

  if (!ok) {
    return { error: "This invite link has already been used." };
  }

  updateTag(messTags.members(inviteRow.messId));
  updateTag(messTags.meals(inviteRow.messId));
  updateTag(messTags.bazar(inviteRow.messId));
  updateTag(messTags.money(inviteRow.messId));
  updateTag(messTags.history(inviteRow.messId));
  await setSessionCookie(inviteRow.userId, inviteRow.tokenVersion);
  await setActiveMessCookie(inviteRow.messId);
  redirect("/");
}
