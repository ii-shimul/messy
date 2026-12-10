"use client";

import { useActionState, useState } from "react";
import { useOnlineStatus } from "@/components/pwa-runtime";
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
  currentUserId,
  origin,
  members,
}: {
  messId: string;
  currentUserId: string;
  origin: string;
  members: MemberSummary[];
}) {
  const isOnline = useOnlineStatus();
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
      <section className="border border-[#1A1A1A] bg-[#FAF7F0] p-5">
        <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
          Invite Roommate
        </h2>

        <form action={createAction} className="mt-4 space-y-3">
          <input type="hidden" name="messId" value={messId} />

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="member-name"
                className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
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
                className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
              />
            </div>

            <div>
              <label
                htmlFor="member-phone"
                className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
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
                className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 font-mono text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
              />
            </div>
          </div>

          {state?.error ? (
            <p
              role="alert"
              className="border border-[#C23A2A] bg-[#F9ECEA] px-3 py-2 text-sm text-[#C23A2A]"
            >
              {state.error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={creating || !isOnline}
            className="w-full cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] transition-colors hover:border-[#1A1A1A] hover:bg-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A] disabled:opacity-60 sm:w-auto"
          >
            {!isOnline
              ? "Offline"
              : creating
                ? "Creating invite..."
                : "Create Invite"}
          </button>
        </form>

        {state?.created && createdInviteUrl && createdWhatsappUrl ? (
          <div className="mt-4 border border-[#2B6A45] bg-[#EAF3ED] p-3.5 text-sm">
            <p className="font-bold text-[#2B6A45]">
              Invite ready for {state.created.name} (
              {formatBdPhoneLocal(state.created.phone)})
              {state.created.isExistingUser ? " · Existing messy user" : ""}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <a
                href={createdWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="border border-[#2B6A45] bg-[#2B6A45] px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#FAF7F0] hover:bg-[#1A1A1A] hover:border-[#1A1A1A]"
              >
                Send on WhatsApp
              </a>
              <button
                type="button"
                onClick={() => handleCopy("new", createdInviteUrl)}
                className="cursor-pointer border border-[#2B6A45] bg-[#FAF7F0] px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#2B6A45] hover:bg-[#F3EEE3]"
              >
                {copiedId === "new" ? "Copied!" : "Copy Invite Link"}
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <section className="border border-[#D6CFC0] bg-[#FAF7F0] p-5">
        <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
          Members ({members.length})
        </h2>

        <ul className="mt-4 divide-y divide-[#D6CFC0]">
          {members.map((member) => (
            <li
              key={member.memberId}
              className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[#1A1A1A]">
                    {member.name}
                  </span>
                  {member.role === "manager" ? (
                    <span className="border border-[#1A1A1A] bg-[#F3EEE3] px-1.5 py-0.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#1A1A1A]">
                      manager
                    </span>
                  ) : null}
                  {member.status !== "active" ? (
                    <span
                      className={`border px-1.5 py-0.5 text-[11px] font-bold tracking-[0.08em] uppercase ${
                        member.status === "pending"
                          ? "border-[#B45309] bg-[#FEF3C7] text-[#B45309]"
                          : "border-[#B7B7B7] bg-[#F3EEE3] text-[#6B6B6B]"
                      }`}
                    >
                      {member.status}
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 font-mono text-xs text-[#6B6B6B] tabular-nums">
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
                      className="border border-[#2B6A45] bg-[#2B6A45] px-2.5 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#FAF7F0] hover:bg-[#1A1A1A] hover:border-[#1A1A1A]"
                    >
                      WhatsApp Invite
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(member.memberId, member.inviteUrl!)
                      }
                      className="cursor-pointer border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] hover:bg-[#F3EEE3]"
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
                      disabled={!isOnline}
                      className="cursor-pointer border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] hover:bg-[#F3EEE3] disabled:opacity-50"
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
                      disabled={!isOnline}
                      className={`cursor-pointer border px-2.5 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase disabled:opacity-50 ${
                        member.status === "inactive"
                          ? "border-[#2B6A45] bg-[#EAF3ED] text-[#2B6A45] hover:bg-[#2B6A45] hover:text-[#FAF7F0]"
                          : "border-[#C23A2A] bg-[#F9ECEA] text-[#C23A2A] hover:bg-[#C23A2A] hover:text-[#FAF7F0]"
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
