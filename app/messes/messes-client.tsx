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
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Your Messes ({messes.length})
        </h2>

        {messes.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            You are not an active member of any mess yet. Create a new mess
            below or ask a manager for a WhatsApp invite link.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-zinc-200 dark:divide-zinc-800">
            {messes.map((mess) => {
              const isActive = mess.messId === activeMessId;
              return (
                <li
                  key={mess.messId}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-zinc-900 dark:text-zinc-100">
                        {mess.messName}
                      </span>
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium capitalize text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                        {mess.role}
                      </span>
                      {isActive ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Active
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <form action={switchMessAction}>
                    <input type="hidden" name="messId" value={mess.messId} />
                    <button
                      type="submit"
                      className="rounded-xl border border-zinc-300 px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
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

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Create New Mess
        </h2>
        <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
          You will become the Manager of the new mess.
        </p>

        <form action={createAction} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="new-mess-name"
              className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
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
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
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
            {creating ? "Creating..." : "Create Mess"}
          </button>
        </form>
      </section>
    </div>
  );
}
