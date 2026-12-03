"use server";

import bcrypt from "bcryptjs";
import { and, eq, gt, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { recordAuditLog } from "@/db/audit";
import { users } from "@/db/schema";
import { normalizeBdPhone } from "@/lib/phone";
import { clearSessionCookie, setSessionCookie } from "@/lib/session";

export type AuthFormState = {
  error?: string;
} | null;

const LoginSchema = z.object({
  phone: z.string().trim().min(1, "Phone number is required."),
  password: z.string().min(1, "Password is required."),
});

const AcceptInviteSchema = z
  .object({
    token: z.string().trim().min(16, "Invalid invite link."),
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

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
    return { error: "Enter a valid Bangladesh phone number (e.g. 01712345678)." };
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

  if (user.status === "pending") {
    return { error: "Account not activated yet. Open your WhatsApp invite link." };
  }

  if (user.status === "inactive") {
    return { error: "Account is deactivated. Contact your manager." };
  }

  if (!user.passwordHash) {
    return { error: "Password not set. Ask your manager for a new invite link." };
  }

  const passwordValid = await bcrypt.compare(
    parsed.data.password,
    user.passwordHash
  );
  if (!passwordValid) {
    return { error: "Invalid phone number or password." };
  }

  await setSessionCookie(user.id, user.tokenVersion);
  redirect("/");
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/login");
}

export async function acceptInviteAction(
  _prevState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = AcceptInviteSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const now = new Date();

  const activated = await db.transaction(async (tx) => {
    const [target] = await tx
      .select({
        id: users.id,
        status: users.status,
        tokenVersion: users.tokenVersion,
      })
      .from(users)
      .where(
        and(
          eq(users.inviteToken, parsed.data.token),
          gt(users.inviteExpiresAt, now),
          ne(users.status, "inactive")
        )
      )
      .limit(1);

    if (!target) {
      return null;
    }

    const nextTokenVersion = target.tokenVersion + 1;

    await tx
      .update(users)
      .set({
        passwordHash,
        status: "active",
        tokenVersion: nextTokenVersion,
        inviteToken: null,
        inviteExpiresAt: null,
      })
      .where(eq(users.id, target.id));

    await recordAuditLog(tx, {
      actorUserId: target.id,
      action: "UPDATE",
      targetTable: "users",
      targetId: target.id,
      oldData: { status: target.status },
      newData: { status: "active", passwordSet: true },
      reason:
        target.status === "pending"
          ? "Account activated via invite link"
          : "Password reset via invite link",
    });

    return { id: target.id, tokenVersion: nextTokenVersion };
  });

  if (!activated) {
    return { error: "This invite link is invalid or expired." };
  }

  await setSessionCookie(activated.id, activated.tokenVersion);
  redirect("/");
}
