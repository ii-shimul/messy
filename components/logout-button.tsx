"use client";

import { logoutAction } from "@/app/actions/auth";
import { useLocale } from "./language-provider";

export function LogoutButton() {
  const { t } = useLocale();

  return (
    <form
      action={logoutAction}
      onSubmit={() => {
        if ("serviceWorker" in navigator) {
          navigator.serviceWorker.controller?.postMessage({
            type: "CLEAR_USER_CACHE",
          });
        }
      }}
    >
      <button
        type="submit"
        className="cursor-pointer border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#6B6B6B] transition-colors hover:border-[#1A1A1A] hover:text-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A]"
      >
        {t.common.logOut}
      </button>
    </form>
  );
}
