import { Suspense } from "react";
import { headers } from "next/headers";
import { asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { AppShell } from "@/components/app-shell";
import { db } from "@/db";
import { messMembers, users } from "@/db/schema";
import { requireMessManager } from "@/lib/auth";
import { messTags } from "@/lib/cache-tags";
import { buildWhatsAppInviteUrl } from "@/lib/phone";
import { getUnreadNotificationCount } from "@/lib/queries";
import { getDhakaToday } from "@/lib/time";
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

async function fetchMessMemberRows(messId: string) {
  "use cache";
  cacheLife("messData");
  cacheTag(messTags.members(messId));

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

  return rows.map((row) => ({
    memberId: row.memberId,
    userId: row.userId,
    name: row.name,
    phone: row.phone,
    role: row.role,
    status: row.status,
    inviteToken: row.inviteToken,
    inviteExpiresAtMs: row.inviteExpiresAt
      ? row.inviteExpiresAt.getTime()
      : null,
  }));
}

async function fetchMessMembers(
  messId: string,
  messName: string,
  origin: string
): Promise<MemberSummary[]> {
  const rows = await fetchMessMemberRows(messId);
  const now = Date.now();

  return rows.map((row) => {
    const hasActiveInvite =
      Boolean(row.inviteToken) &&
      row.inviteExpiresAtMs !== null &&
      row.inviteExpiresAtMs > now &&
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
  const [context, origin] = await Promise.all([
    requireMessManager(),
    getOrigin(),
  ]);
  const [members, unreadCount] = await Promise.all([
    fetchMessMembers(context.mess.id, context.mess.name, origin),
    getUnreadNotificationCount(context.mess.id, context.user.id),
  ]);
  const today = getDhakaToday();

  return (
    <AppShell context={context} today={today} unreadCount={unreadCount}>
      <MembersClient
        messId={context.mess.id}
        messName={context.mess.name}
        currentUserId={context.user.id}
        origin={origin}
        members={members}
      />
    </AppShell>
  );
}

export default function MembersPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#F3EEE3] px-4 py-6">
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="h-44 border border-[#D6CFC0] bg-[#FAF7F0]" />
            <div className="h-64 border border-[#D6CFC0] bg-[#FAF7F0]" />
          </div>
        </div>
      }
    >
      <MembersContent />
    </Suspense>
  );
}
