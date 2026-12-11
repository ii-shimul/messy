"use client";

import Link from "next/link";
import type { UserRole } from "@/db/schema";
import { formatRole, toLocaleDigits } from "@/lib/i18n/format";
import { useLocale } from "./language-provider";
import { LanguageToggle } from "./language-toggle";
import { LogoutButton } from "./logout-button";

export function AppHeaderClient({
  messName,
  role,
  userName,
  phoneLocal,
  messCount,
}: {
  messName: string;
  role: UserRole;
  userName: string;
  phoneLocal: string;
  messCount: number;
}) {
  const { locale, t } = useLocale();

  return (
    <header className="border-t-2 border-b border-[#1A1A1A] bg-[#FAF7F0]">
      <div className="mx-auto flex max-w-2xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-2xl font-bold tracking-[-0.015em] text-[#1A1A1A]">
              {messName}
            </h1>
            <span className="border border-[#1A1A1A] bg-[#F3EEE3] px-2 py-0.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#1A1A1A]">
              {formatRole(role, locale)}
            </span>
          </div>
          <p className="mt-1 font-mono text-xs text-[#6B6B6B] tabular-nums">
            {userName} · {toLocaleDigits(phoneLocal, locale)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/messes"
            className="border border-[#1A1A1A] bg-[#FAF7F0] px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] transition-colors hover:bg-[#F3EEE3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A]"
          >
            {messCount > 1
              ? `${t.header.switchMess} (${toLocaleDigits(messCount, locale)})`
              : t.header.messes}
          </Link>

          {role === "manager" ? (
            <Link
              href="/members"
              className="border border-[#1A1A1A] bg-[#FAF7F0] px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] transition-colors hover:bg-[#F3EEE3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A]"
            >
              {t.header.members}
            </Link>
          ) : null}

          <LanguageToggle />
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
