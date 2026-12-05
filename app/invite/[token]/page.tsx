import { Suspense } from "react";
import Link from "next/link";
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
  const { token } = await paramsPromise;
  const [invited, signedInUser] = await Promise.all([
    lookupActiveInvite(token),
    getOptionalUser(),
  ]);

  if (!invited) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
          This invite link is invalid or has expired. Ask your manager to send a
          new WhatsApp invite.
        </p>
        <Link
          href="/login"
          className="block w-full rounded-xl border border-zinc-300 px-4 py-2.5 text-center text-sm font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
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
      <div className="rounded-xl bg-zinc-100 px-3.5 py-2.5 text-sm dark:bg-zinc-800">
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          Invited to {invited.messName}
        </p>
        <p className="mt-1 font-medium text-zinc-900 dark:text-zinc-100">
          {invited.name}
        </p>
        <p className="text-zinc-600 dark:text-zinc-400">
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
    <main className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4 py-8 dark:bg-zinc-950">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-5">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Join mess
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Accept your invitation on messy.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="h-44 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />
          }
        >
          <InviteGate paramsPromise={params} />
        </Suspense>
      </div>
    </main>
  );
}
