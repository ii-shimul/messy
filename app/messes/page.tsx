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
    <main className="min-h-dvh bg-[#F3EEE3]">
      <header className="border-t-2 border-b border-[#1A1A1A] bg-[#FAF7F0]">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-4">
          <div>
            <h1 className="font-serif text-xl font-bold text-[#1A1A1A]">
              Messes
            </h1>
            <p className="text-xs text-[#6B6B6B]">
              Switch active mess or create a new one
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="border border-[#1A1A1A] bg-[#FAF7F0] px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] hover:bg-[#F3EEE3]"
            >
              Dashboard
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                className="cursor-pointer border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#6B6B6B] hover:border-[#1A1A1A] hover:text-[#1A1A1A]"
              >
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-2xl px-4 py-6">
        <Suspense
          fallback={
            <div className="space-y-4">
              <div className="h-40 border border-[#D6CFC0] bg-[#FAF7F0]" />
              <div className="h-44 border border-[#D6CFC0] bg-[#FAF7F0]" />
            </div>
          }
        >
          <MessesContent />
        </Suspense>
      </div>
    </main>
  );
}
