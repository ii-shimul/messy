import { Suspense } from "react";
import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { getUserActiveMesses, requireUser } from "@/lib/auth";
import { readActiveMessCookie } from "@/lib/session";
import { MessesClient } from "./messes-client";

async function MessesContent() {
  const user = await requireUser();
  const [messes, cookieMessId] = await Promise.all([
    getUserActiveMesses(user.id),
    readActiveMessCookie(),
  ]);

  const activeMessId =
    (cookieMessId && messes.some((m) => m.messId === cookieMessId)
      ? cookieMessId
      : messes[0]?.messId) ?? null;

  return <MessesClient activeMessId={activeMessId} messes={messes} />;
}

export default function MessesPage() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 py-6">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            Messes
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Switch active mess or create a new one
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="rounded-xl border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Dashboard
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

      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="h-40 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-44 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
          </div>
        }
      >
        <MessesContent />
      </Suspense>
    </main>
  );
}
