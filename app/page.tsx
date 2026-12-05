import { Suspense } from "react";
import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { requireMessContext } from "@/lib/auth";
import { formatBdPhoneLocal } from "@/lib/phone";
import { getDhakaMonth, getDhakaToday } from "@/lib/time";

async function DashboardContent() {
  const { user, mess, membership, messes } = await requireMessContext();
  const today = getDhakaToday();
  const currentMonth = getDhakaMonth();

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
              {mess.name}
            </h1>
            <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium capitalize text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {membership.role}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
            {user.name} ({formatBdPhoneLocal(user.phone)}) · {today} (
            {currentMonth})
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/messes"
            className="rounded-xl border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {messes.length > 1
              ? `Switch Mess (${messes.length})`
              : "Messes"}
          </Link>

          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-xl border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Log out
            </button>
          </form>
        </div>
      </header>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Phase 1 Active
        </h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Multi-tenant accounts, mess switching, and WhatsApp invites are ready.
          Meal toggles, bazar tracking, and settlements arrive in Phases 2–3.
        </p>

        {membership.role === "manager" ? (
          <div className="mt-4">
            <Link
              href="/members"
              className="inline-flex items-center rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Manage Members & Invites
            </Link>
          </div>
        ) : null}
      </section>
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 py-6">
      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="h-24 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-36 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
          </div>
        }
      >
        <DashboardContent />
      </Suspense>
    </main>
  );
}
