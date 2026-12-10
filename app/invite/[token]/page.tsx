import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { messMembers, messes, users } from "@/db/schema";
import { getOptionalUser } from "@/lib/auth";
import { formatBdPhoneLocal } from "@/lib/phone";
import { InviteForm, type InviteMode } from "./invite-form";

async function lookupActiveInvite(token: string) {
  const [row] = await db
    .select({
      userId: users.id,
      name: users.name,
      phone: users.phone,
      hasPassword: users.passwordHash,
      messName: messes.name,
    })
    .from(messMembers)
    .innerJoin(users, eq(messMembers.userId, users.id))
    .innerJoin(messes, eq(messMembers.messId, messes.id))
    .where(
      and(
        eq(messMembers.inviteToken, token),
        gt(messMembers.inviteExpiresAt, new Date()),
        eq(messMembers.status, "pending")
      )
    )
    .limit(1);

  return row ?? null;
}

async function InviteGate({
  paramsPromise,
}: {
  paramsPromise: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await paramsPromise;
  const [invited, signedInUser] = await Promise.all([
    lookupActiveInvite(token),
    getOptionalUser(),
  ]);

  if (!invited) {
    return (
      <div className="space-y-4">
        <p className="border border-[#B45309] bg-[#FEF3C7] px-3 py-2.5 text-sm text-[#B45309]">
          This invite link is invalid or has expired. Ask your manager to send a
          new WhatsApp invite.
        </p>
        <Link
          href="/login"
          className="block w-full border border-[#1A1A1A] bg-[#FAF7F0] px-4 py-2.5 text-center text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] hover:bg-[#F3EEE3]"
        >
          Back to login
        </Link>
      </div>
    );
  }

  const mode: InviteMode = !invited.hasPassword
    ? "new-user"
    : signedInUser?.id === invited.userId
      ? "signed-in"
      : "existing-password";

  return (
    <div className="space-y-5">
      <div className="border border-[#D6CFC0] bg-[#F3EEE3] px-3.5 py-3 text-sm">
        <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#C23A2A]">
          Invited to {invited.messName}
        </div>
        <p className="mt-1 font-bold text-[#1A1A1A]">{invited.name}</p>
        <p className="font-mono text-xs text-[#6B6B6B] tabular-nums">
          {formatBdPhoneLocal(invited.phone)}
        </p>
      </div>
      <InviteForm token={token} messName={invited.messName} mode={mode} />
    </div>
  );
}

export default function InvitePage({
  params,
}: PageProps<"/invite/[token]">) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#F3EEE3] px-4 py-8">
      <div className="w-full max-w-sm border border-[#1A1A1A] border-t-2 bg-[#FAF7F0] p-6">
        <div className="mb-5 border-b border-[#D6CFC0] pb-4">
          <h1 className="font-serif text-2xl font-bold tracking-[-0.015em] text-[#1A1A1A]">
            Join mess
          </h1>
          <p className="mt-1 text-sm text-[#6B6B6B]">
            Accept your invitation on messy.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="h-44 border border-[#D6CFC0] bg-[#F3EEE3]" />
          }
        >
          <InviteGate paramsPromise={params} />
        </Suspense>
      </div>
    </main>
  );
}
