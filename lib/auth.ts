import "server-only";
import { cache } from "react";
import { and, asc, eq, isNull } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/db";
import {
  messMembers,
  messes,
  users,
  type MemberStatus,
  type UserRole,
} from "@/db/schema";
import { messTags } from "./cache-tags";
import { readAuthCookies, readSessionCookie } from "./session";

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
    allowMemberMealToggle: boolean;
  };
  membership: {
    id: string;
    role: UserRole;
    lunch: boolean;
    dinner: boolean;
  };
  messes: MessMembershipSummary[];
};

type CachedContextResolution =
  | { status: "unauthenticated" }
  | { status: "no_mess"; user: AuthUser }
  | { status: "ok"; context: MessContext };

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
export const getOptionalUser = cache(async (): Promise<AuthUser | null> => {
  await connection();
  return fetchActiveUserFromSession();
});

async function getPrivateMessContext(): Promise<CachedContextResolution> {
  "use cache: private";
  cacheLife("messData");

  const { session, activeMessId } = await readAuthCookies();
  if (!session) {
    return { status: "unauthenticated" };
  }

  const rows = await db
    .select({
      userId: users.id,
      userName: users.name,
      userPhone: users.phone,
      userStatus: users.status,
      tokenVersion: users.tokenVersion,
      memberId: messMembers.id,
      messId: messes.id,
      messName: messes.name,
      allowMemberMealToggle: messes.allowMemberMealToggle,
      memberRole: messMembers.role,
      memberStatus: messMembers.status,
      lunch: messMembers.lunch,
      dinner: messMembers.dinner,
    })
    .from(users)
    .leftJoin(
      messMembers,
      and(
        eq(messMembers.userId, users.id),
        eq(messMembers.status, "active"),
        isNull(messMembers.inviteToken)
      )
    )
    .leftJoin(messes, eq(messMembers.messId, messes.id))
    .where(eq(users.id, session.userId))
    .orderBy(asc(messMembers.createdAt));

  const first = rows[0];
  if (
    !first ||
    first.userStatus !== "active" ||
    first.tokenVersion !== session.tokenVersion
  ) {
    return { status: "unauthenticated" };
  }

  const user: AuthUser = {
    id: first.userId,
    name: first.userName,
    phone: first.userPhone,
  };

  const activeMesses: Array<
    MessMembershipSummary & { allowMemberMealToggle: boolean }
  > = [];
  for (const row of rows) {
    if (
      row.memberId &&
      row.messId &&
      row.messName &&
      row.allowMemberMealToggle !== null &&
      row.memberRole &&
      row.memberStatus &&
      row.lunch !== null &&
      row.dinner !== null
    ) {
      activeMesses.push({
        messId: row.messId,
        messName: row.messName,
        allowMemberMealToggle: row.allowMemberMealToggle,
        memberId: row.memberId,
        role: row.memberRole,
        status: row.memberStatus,
        lunch: row.lunch,
        dinner: row.dinner,
      });
    }
  }

  if (activeMesses.length === 0) {
    return { status: "no_mess", user };
  }

  const current =
    (activeMessId
      ? activeMesses.find((m) => m.messId === activeMessId)
      : undefined) ?? activeMesses[0];

  cacheTag(messTags.members(current.messId), messTags.meals(current.messId));

  return {
    status: "ok",
    context: {
      user,
      mess: {
        id: current.messId,
        name: current.messName,
        allowMemberMealToggle: current.allowMemberMealToggle,
      },
      membership: {
        id: current.memberId,
        role: current.role,
        lunch: current.lunch,
        dinner: current.dinner,
      },
      messes: activeMesses.map((m) => ({
        messId: m.messId,
        messName: m.messName,
        memberId: m.memberId,
        role: m.role,
        status: m.status,
        lunch: m.lunch,
        dinner: m.dinner,
      })),
    },
  };
}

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
      and(
        eq(messMembers.userId, userId),
        eq(messMembers.status, "active"),
        isNull(messMembers.inviteToken)
      )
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
  const resolution = await getPrivateMessContext();
  if (resolution.status === "unauthenticated") {
    redirect("/login");
  }
  if (resolution.status === "no_mess") {
    redirect("/messes");
  }
  return resolution.context;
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
  const session = await readSessionCookie();
  if (!session) {
    throw new Error("Unauthorized");
  }

  const [row] = await db
    .select({
      userId: users.id,
      userName: users.name,
      userPhone: users.phone,
      userStatus: users.status,
      tokenVersion: users.tokenVersion,
      memberId: messMembers.id,
      memberMessId: messMembers.messId,
      memberRole: messMembers.role,
    })
    .from(users)
    .leftJoin(
      messMembers,
      and(
        eq(messMembers.userId, users.id),
        eq(messMembers.messId, messId),
        eq(messMembers.status, "active"),
        isNull(messMembers.inviteToken)
      )
    )
    .where(eq(users.id, session.userId))
    .limit(1);

  if (
    !row ||
    row.userStatus !== "active" ||
    row.tokenVersion !== session.tokenVersion
  ) {
    throw new Error("Unauthorized");
  }

  if (!row.memberId || !row.memberMessId || !row.memberRole) {
    throw new Error("Forbidden");
  }

  return {
    user: {
      id: row.userId,
      name: row.userName,
      phone: row.userPhone,
    },
    membership: {
      id: row.memberId,
      messId: row.memberMessId,
      role: row.memberRole,
    },
  };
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
