import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/actions/auth";
import type { MessContext } from "@/lib/auth";
import { formatBdPhoneLocal } from "@/lib/phone";
import { BottomNav } from "./bottom-nav";

export function AppShell({
  context,
  today,
  unreadCount = 0,
  children,
}: {
  context: MessContext;
  today: string;
  unreadCount?: number;
  children: ReactNode;
}) {
  const { user, mess, membership, messes } = context;

  return (
    <div className="min-h-dvh bg-[#F3EEE3] text-[#1A1A1A]">
      <header className="border-t-2 border-b border-[#1A1A1A] bg-[#FAF7F0]">
        <div className="mx-auto flex max-w-2xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-serif text-2xl font-bold tracking-[-0.015em] text-[#1A1A1A]">
                {mess.name}
              </h1>
              <span className="border border-[#1A1A1A] bg-[#F3EEE3] px-2 py-0.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#1A1A1A]">
                {membership.role}
              </span>
            </div>
            <p className="mt-1 font-mono text-xs text-[#6B6B6B] tabular-nums">
              {user.name} · {formatBdPhoneLocal(user.phone)} · {today} (Asia/Dhaka)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/messes"
              className="border border-[#1A1A1A] bg-[#FAF7F0] px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] transition-colors hover:bg-[#F3EEE3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A]"
            >
              {messes.length > 1
                ? `Switch (${messes.length})`
                : "Messes"}
            </Link>

            {membership.role === "manager" ? (
              <Link
                href="/members"
                className="border border-[#1A1A1A] bg-[#FAF7F0] px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] transition-colors hover:bg-[#F3EEE3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A]"
              >
                Members
              </Link>
            ) : null}

            <form action={logoutAction}>
              <button
                type="submit"
                className="cursor-pointer border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#6B6B6B] transition-colors hover:border-[#1A1A1A] hover:text-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A]"
              >
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 py-5 pb-24">
        {children}
      </main>

      <BottomNav unreadCount={unreadCount} />
    </div>
  );
}
