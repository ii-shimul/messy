import { Suspense } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { messMembers, users } from "@/db/schema";
import { requireMessManager } from "@/lib/auth";
import { buildWhatsAppInviteUrl } from "@/lib/phone";
import { MembersClient, type MemberSummary } from "./members-client";

async function getOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto =
    h.get("x-forwarded-proto") ??
    (host.startsWith("localhost") || host.startsWith("127.0.0.1")
      ? "http"
      : "https");
  return `${proto}://${host}`;
}

async function fetchMessMembers(
  messId: string,
  messName: string,
  origin: string
): Promise<MemberSummary[]> {
  const rows = await db
    .select({
      memberId: messMembers.id,
      userId: users.id,
      name: users.name,
      phone: users.phone,
      role: messMembers.role,
      status: messMembers.status,
      inviteToken: messMembers.inviteToken,
      inviteExpiresAt: messMembers.inviteExpiresAt,
    })
    .from(messMembers)
    .innerJoin(users, eq(messMembers.userId, users.id))
    .where(eq(messMembers.messId, messId))
    .orderBy(asc(messMembers.createdAt));

  const now = Date.now();
  return rows.map((row) => {
    const hasActiveInvite =
      Boolean(row.inviteToken) &&
      row.inviteExpiresAt !== null &&
      row.inviteExpiresAt.getTime() > now &&
      row.status === "pending";

    const inviteUrl = hasActiveInvite
      ? `${origin}/invite/${row.inviteToken}`
      : null;

    return {
      memberId: row.memberId,
      userId: row.userId,
      name: row.name,
      phone: row.phone,
      role: row.role,
      status: row.status,
      inviteUrl,
      whatsappUrl: inviteUrl
        ? buildWhatsAppInviteUrl(row.phone, row.name, messName, inviteUrl)
        : null,
    };
  });
}

async function MembersContent() {
  const [{ user, mess }, origin] = await Promise.all([
    requireMessManager(),
    getOrigin(),
  ]);
  const members = await fetchMessMembers(mess.id, mess.name, origin);

  return (
    <MembersClient
      messId={mess.id}
      messName={mess.name}
      currentUserId={user.id}
      origin={origin}
      members={members}
    />
  );
}

export default function MembersPage() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 py-6">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            Members & Invites
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Manager access control
          </p>
        </div>
        <Link
          href="/"
          className="rounded-xl border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Dashboard
        </Link>
      </header>

      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="h-44 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-64 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
          </div>
        }
      >
        <MembersContent />
      </Suspense>
    </main>
  );
}
