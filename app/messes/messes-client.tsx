"use client";

import { useActionState } from "react";
import {
  createMessAction,
  switchMessAction,
  type CreateMessState,
} from "@/app/actions/messes";
import type { MessMembershipSummary } from "@/lib/auth";

export function MessesClient({
  activeMessId,
  messes,
}: {
  activeMessId: string | null;
  messes: MessMembershipSummary[];
}) {
  const [state, createAction, creating] = useActionState<
    CreateMessState,
    FormData
  >(createMessAction, null);

  return (
    <div className="space-y-6">
      <section className="border border-[#1A1A1A] bg-[#FAF7F0] p-5">
        <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
          Your Messes ({messes.length})
        </h2>

        {messes.length === 0 ? (
          <p className="mt-2 text-sm text-[#6B6B6B]">
            You are not an active member of any mess yet. Create a new mess
            below or ask a manager for a WhatsApp invite link.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[#D6CFC0]">
            {messes.map((mess) => {
              const isActive = mess.messId === activeMessId;
              return (
                <li
                  key={mess.messId}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-base font-bold text-[#1A1A1A]">
                        {mess.messName}
                      </span>
                      <span className="border border-[#1A1A1A] bg-[#F3EEE3] px-2 py-0.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#1A1A1A]">
                        {mess.role}
                      </span>
                      {isActive ? (
                        <span className="border border-[#2B6A45] bg-[#EAF3ED] px-2 py-0.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#2B6A45]">
                          Active
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <form action={switchMessAction}>
                    <input type="hidden" name="messId" value={mess.messId} />
                    <button
                      type="submit"
                      className={`cursor-pointer border px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A] ${
                        isActive
                          ? "border-[#1A1A1A] bg-[#1A1A1A] text-[#FAF7F0]"
                          : "border-[#1A1A1A] bg-[#FAF7F0] text-[#1A1A1A] hover:bg-[#F3EEE3]"
                      }`}
                    >
                      {isActive ? "Open" : "Switch"}
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="border border-[#D6CFC0] bg-[#FAF7F0] p-5">
        <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
          Create New Mess
        </h2>
        <p className="mt-0.5 text-sm text-[#6B6B6B]">
          You will become the Manager of the new mess.
        </p>

        <form action={createAction} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="new-mess-name"
              className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
            >
              Mess Name
            </label>
            <input
              id="new-mess-name"
              name="name"
              type="text"
              required
              minLength={2}
              placeholder="Dhanmondi Flat 4B"
              className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
            />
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
            disabled={creating}
            className="w-full cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] transition-colors hover:border-[#1A1A1A] hover:bg-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A] disabled:opacity-60 sm:w-auto"
          >
            {creating ? "Creating..." : "Create Mess"}
          </button>
        </form>
      </section>
    </div>
  );
}
