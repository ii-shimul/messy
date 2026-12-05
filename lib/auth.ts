import "server-only";
import { cache } from "react";
import { and, asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { messMembers, messes, users, type MemberStatus, type UserRole } from "@/db/schema";
import { readActiveMessCookie, readSessionCookie } from "./session";

export type AuthUser = {
  id: string;
  name: string;
  phone: string;
};

export type MessMembershipSummary = {
  messId: string;
  messName: string;
  memberId: string;
  role: UserRole;
  status: MemberStatus;
  lunch: boolean;
  dinner: boolean;
};

export type MessContext = {
  user: AuthUser;
  mess: {
    id: string;
    name: string;
  };
  membership: {
    id: string;
    role: UserRole;
    lunch: boolean;
    dinner: boolean;
  };
  messes: MessMembershipSummary[];
};

async function fetchActiveUserFromSession(): Promise<AuthUser | null> {
  const session = await readSessionCookie();
  if (!session) {
    return null;
  }

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      phone: users.phone,
      status: users.status,
      tokenVersion: users.tokenVersion,
    })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (
    !user ||
    user.status !== "active" ||
    user.tokenVersion !== session.tokenVersion
  ) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
  };
}

/** Per-request cached session lookup for Server Components inside `<Suspense>`. */
export const getOptionalUser = cache(fetchActiveUserFromSession);

export async function getUserActiveMesses(
  userId: string
): Promise<MessMembershipSummary[]> {
  return db
    .select({
      messId: messes.id,
      messName: messes.name,
      memberId: messMembers.id,
      role: messMembers.role,
      status: messMembers.status,
      lunch: messMembers.lunch,
      dinner: messMembers.dinner,
    })
    .from(messMembers)
    .innerJoin(messes, eq(messMembers.messId, messes.id))
    .where(
      and(eq(messMembers.userId, userId), eq(messMembers.status, "active"))
    )
    .orderBy(asc(messMembers.createdAt));
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getOptionalUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireMessContext(): Promise<MessContext> {
  const user = await requireUser();
  const [activeMesses, cookieMessId] = await Promise.all([
    getUserActiveMesses(user.id),
    readActiveMessCookie(),
  ]);

  if (activeMesses.length === 0) {
    redirect("/messes");
  }

  const current =
    (cookieMessId
      ? activeMesses.find((m) => m.messId === cookieMessId)
      : undefined) ?? activeMesses[0];

  return {
    user,
    mess: {
      id: current.messId,
      name: current.messName,
    },
    membership: {
      id: current.memberId,
      role: current.role,
      lunch: current.lunch,
      dinner: current.dinner,
    },
    messes: activeMesses,
  };
}

export async function requireMessManager(): Promise<MessContext> {
  const context = await requireMessContext();
  if (context.membership.role !== "manager") {
    redirect("/");
  }
  return context;
}

/** Uncached session check for Server Actions and Route Handlers. */
export async function requireActionUser(): Promise<AuthUser> {
  const user = await fetchActiveUserFromSession();
  if (!user) {
    throw new Error("Unauthorized");
  }
  return user;
}

export async function requireActionMessMember(messId: string): Promise<{
  user: AuthUser;
  membership: { id: string; messId: string; role: UserRole };
}> {
  const user = await requireActionUser();
  const [membership] = await db
    .select({
      id: messMembers.id,
      messId: messMembers.messId,
      role: messMembers.role,
    })
    .from(messMembers)
    .where(
      and(
        eq(messMembers.messId, messId),
        eq(messMembers.userId, user.id),
        eq(messMembers.status, "active")
      )
    )
    .limit(1);

  if (!membership) {
    throw new Error("Forbidden");
  }

  return { user, membership };
}

export async function requireActionMessManager(messId: string): Promise<{
  user: AuthUser;
  membership: { id: string; messId: string; role: UserRole };
}> {
  const result = await requireActionMessMember(messId);
  if (result.membership.role !== "manager") {
    throw new Error("Forbidden");
  }
  return result;
}
