"use client";

import { useLocale } from "./language-provider";

export function ReloadButton() {
  const { t } = useLocale();

  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A]"
    >
      {t.common.retry}
    </button>
  );
}
