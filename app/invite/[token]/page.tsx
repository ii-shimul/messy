import { Suspense } from "react";
import { connection } from "next/server";
import { and, eq, gt, ne } from "drizzle-orm";
import { db } from "@/db";
import { messMembers, messes, users } from "@/db/schema";
import { getOptionalUser } from "@/lib/auth";
import { formatBdPhoneLocal } from "@/lib/phone";
import {
  InviteForm,
  InviteInvalidState,
  InvitePageHeader,
  InviteSummaryBanner,
  type InviteMode,
} from "./invite-form";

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
        ne(messMembers.status, "inactive")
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
    return <InviteInvalidState />;
  }

  const mode: InviteMode = !invited.hasPassword
    ? "new-user"
    : signedInUser?.id === invited.userId
      ? "signed-in"
      : "existing-password";

  return (
    <div className="space-y-5">
      <InviteSummaryBanner
        messName={invited.messName}
        name={invited.name}
        phoneLocal={formatBdPhoneLocal(invited.phone)}
      />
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
        <InvitePageHeader />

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
