"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { toLocaleDigits } from "@/lib/i18n/format";
import { useLocale } from "./language-provider";

type NavKey = "home" | "meals" | "bazar" | "money" | "history";

type NavItem = {
  href: string;
  key: NavKey;
  icon: ReactNode;
};

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    key: "home",
    icon: (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        aria-hidden="true"
      >
        <path d="M3 10.5L12 3l9 7.5V21H3V10.5Z" />
        <path d="M9 21v-7h6v7" />
      </svg>
    ),
  },
  {
    href: "/meals",
    key: "meals",
    icon: (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        aria-hidden="true"
      >
        <rect x="3" y="4" width="18" height="17" />
        <path d="M3 9h18M9 4v17M15 9v12" />
      </svg>
    ),
  },
  {
    href: "/bazar",
    key: "bazar",
    icon: (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        aria-hidden="true"
      >
        <path d="M6 7h12l1 13H5L6 7Z" />
        <path d="M9 7V5a3 3 0 0 1 6 0v2" />
      </svg>
    ),
  },
  {
    href: "/money",
    key: "money",
    icon: (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        aria-hidden="true"
      >
        <rect x="2" y="6" width="20" height="12" />
        <circle cx="12" cy="12" r="2.5" />
      </svg>
    ),
  },
  {
    href: "/history",
    key: "history",
    icon: (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        aria-hidden="true"
      >
        <path d="M4 6h16M4 12h16M4 18h10" />
      </svg>
    ),
  },
];

export function BottomNav({ unreadCount = 0 }: { unreadCount?: number }) {
  const pathname = usePathname();
  const { locale, t } = useLocale();

  return (
    <nav
      aria-label={t.nav.ariaLabel}
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-[#1A1A1A] bg-[#FAF7F0]"
    >
      <div className="mx-auto grid max-w-2xl grid-cols-5">
        {NAV_ITEMS.map((item, idx) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 border-t-2 px-1 py-2.5 text-[11px] font-bold tracking-[0.06em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C23A2A] ${
                idx < NAV_ITEMS.length - 1 ? "border-r border-[#D6CFC0]" : ""
              } ${
                isActive
                  ? "border-t-[#C23A2A] bg-[#1A1A1A] text-[#FAF7F0]"
                  : "border-t-transparent text-[#6B6B6B] hover:bg-[#F3EEE3] hover:text-[#1A1A1A]"
              }`}
            >
              {item.icon}
              <span>{t.nav[item.key]}</span>
              {item.href === "/history" && unreadCount > 0 ? (
                <span
                  aria-label={`${toLocaleDigits(unreadCount, locale)} ${t.nav.unreadAlertsSuffix}`}
                  className="absolute top-1.5 right-2 bg-[#C23A2A] px-1 font-mono text-[11px] leading-tight font-bold text-[#FAF7F0] tabular-nums"
                >
                  {toLocaleDigits(unreadCount, locale)}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
