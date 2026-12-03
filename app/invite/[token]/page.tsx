import { Suspense } from "react";
import Link from "next/link";
import { and, eq, gt, ne } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { formatBdPhoneLocal } from "@/lib/phone";
import { InviteForm } from "./invite-form";

async function InviteGate({
  paramsPromise,
}: {
  paramsPromise: Promise<{ token: string }>;
}) {
  const { token } = await paramsPromise;

  const [invited] = await db
    .select({
      name: users.name,
      phone: users.phone,
      status: users.status,
    })
    .from(users)
    .where(
      and(
        eq(users.inviteToken, token),
        gt(users.inviteExpiresAt, new Date()),
        ne(users.status, "inactive")
      )
    )
    .limit(1);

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

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-zinc-100 px-3.5 py-2.5 text-sm dark:bg-zinc-800">
        <p className="font-medium text-zinc-900 dark:text-zinc-100">
          {invited.name}
        </p>
        <p className="text-zinc-600 dark:text-zinc-400">
          {formatBdPhoneLocal(invited.phone)}
        </p>
      </div>
      <InviteForm token={token} />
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
            Set your password
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Activate your messy account with a password.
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
