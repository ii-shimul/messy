import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users, type UserRole } from "@/db/schema";
import { readSessionCookie } from "./session";

export type AuthUser = {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  lunch: boolean;
  dinner: boolean;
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
      role: users.role,
      lunch: users.lunch,
      dinner: users.dinner,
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
    role: user.role,
    lunch: user.lunch,
    dinner: user.dinner,
  };
}

/** Per-request cached session lookup for Server Components inside `<Suspense>`. */
export const getOptionalUser = cache(fetchActiveUserFromSession);

export async function requireUser(): Promise<AuthUser> {
  const user = await getOptionalUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireManager(): Promise<AuthUser> {
  const user = await requireUser();
  if (user.role !== "manager") {
    redirect("/");
  }
  return user;
}

/** Uncached session check for Server Actions and Route Handlers. */
export async function requireActionUser(): Promise<AuthUser> {
  const user = await fetchActiveUserFromSession();
  if (!user) {
    throw new Error("Unauthorized");
  }
  return user;
}

export async function requireActionManager(): Promise<AuthUser> {
  const user = await requireActionUser();
  if (user.role !== "manager") {
    throw new Error("Forbidden");
  }
  return user;
}
