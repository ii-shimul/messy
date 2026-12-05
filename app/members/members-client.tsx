"use client";

import { useActionState, useState } from "react";
import {
  createMemberInviteAction,
  reissueInviteAction,
  setMemberStatusAction,
  type CreateInviteState,
} from "@/app/actions/members";
import { buildWhatsAppInviteUrl, formatBdPhoneLocal } from "@/lib/phone";
import type { MemberStatus, UserRole } from "@/db/schema";

export type MemberSummary = {
  memberId: string;
  userId: string;
  name: string;
  phone: string;
  role: UserRole;
  status: MemberStatus;
  inviteUrl: string | null;
  whatsappUrl: string | null;
};

export function MembersClient({
  messId,
  messName,
  currentUserId,
  origin,
  members,
}: {
  messId: string;
  messName: string;
  currentUserId: string;
  origin: string;
  members: MemberSummary[];
}) {
  const [state, createAction, creating] = useActionState<
    CreateInviteState,
    FormData
  >(createMemberInviteAction, null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleCopy(id: string, url: string) {
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 2000);
  }

  const createdInviteUrl = state?.created
    ? `${origin}/invite/${state.created.inviteToken}`
    : null;
  const createdWhatsappUrl =
    state?.created && createdInviteUrl
      ? buildWhatsAppInviteUrl(
          state.created.phone,
          state.created.name,
          state.created.messName,
          createdInviteUrl
        )
      : null;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Invite Roommate to {messName}
        </h2>
        <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
          Generates a 48-hour WhatsApp invite link for this mess.
        </p>

        <form action={createAction} className="mt-4 space-y-3">
          <input type="hidden" name="messId" value={messId} />

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="member-name"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Name
              </label>
              <input
                id="member-name"
                name="name"
                type="text"
                required
                minLength={2}
                placeholder="Karim"
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div>
              <label
                htmlFor="member-phone"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Bangladesh Phone
              </label>
              <input
                id="member-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                required
                placeholder="01712345678"
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>

          {state?.error ? (
            <p
              role="alert"
              className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300"
            >
              {state.error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={creating}
            className="w-full rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60 sm:w-auto dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {creating ? "Creating invite..." : "Create Invite"}
          </button>
        </form>

        {state?.created && createdInviteUrl && createdWhatsappUrl ? (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm dark:border-emerald-900 dark:bg-emerald-950/40">
            <p className="font-medium text-emerald-900 dark:text-emerald-200">
              Invite ready for {state.created.name} (
              {formatBdPhoneLocal(state.created.phone)})
              {state.created.isExistingUser ? " · Existing messy user" : ""}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <a
                href={createdWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Send on WhatsApp
              </a>
              <button
                type="button"
                onClick={() => handleCopy("new", createdInviteUrl)}
                className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-zinc-900 dark:text-emerald-200"
              >
                {copiedId === "new" ? "Copied!" : "Copy Invite Link"}
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          {messName} Members ({members.length})
        </h2>

        <ul className="mt-4 divide-y divide-zinc-200 dark:divide-zinc-800">
          {members.map((member) => (
            <li
              key={member.memberId}
              className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {member.name}
                  </span>
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium capitalize text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {member.role}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
                      member.status === "active"
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                        : member.status === "pending"
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          : "bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                    }`}
                  >
                    {member.status}
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
                  {formatBdPhoneLocal(member.phone)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {member.whatsappUrl && member.inviteUrl ? (
                  <>
                    <a
                      href={member.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      WhatsApp Invite
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(member.memberId, member.inviteUrl!)
                      }
                      className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      {copiedId === member.memberId ? "Copied!" : "Copy Link"}
                    </button>
                  </>
                ) : null}

                {member.status === "pending" ? (
                  <form action={reissueInviteAction}>
                    <input type="hidden" name="messId" value={messId} />
                    <input
                      type="hidden"
                      name="memberId"
                      value={member.memberId}
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      New Invite
                    </button>
                  </form>
                ) : null}

                {member.userId !== currentUserId &&
                member.status !== "pending" ? (
                  <form action={setMemberStatusAction}>
                    <input type="hidden" name="messId" value={messId} />
                    <input
                      type="hidden"
                      name="memberId"
                      value={member.memberId}
                    />
                    <input
                      type="hidden"
                      name="nextStatus"
                      value={
                        member.status === "inactive" ? "active" : "inactive"
                      }
                    />
                    <button
                      type="submit"
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                        member.status === "inactive"
                          ? "border border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
                          : "border border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300"
                      }`}
                    >
                      {member.status === "inactive"
                        ? "Reactivate"
                        : "Deactivate"}
                    </button>
                  </form>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
