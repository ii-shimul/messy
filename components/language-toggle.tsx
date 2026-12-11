"use client";

import { useLocale } from "./language-provider";

export function LanguageToggle() {
  const { locale, setLocale, t } = useLocale();

  return (
    <div
      role="group"
      aria-label={t.common.toggleAriaLabel}
      className="inline-flex border border-[#1A1A1A] bg-[#FAF7F0]"
    >
      <button
        type="button"
        aria-pressed={locale === "en"}
        onClick={() => setLocale("en")}
        className={`cursor-pointer border-r border-[#1A1A1A] px-2.5 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C23A2A] ${
          locale === "en"
            ? "bg-[#1A1A1A] text-[#FAF7F0]"
            : "bg-[#FAF7F0] text-[#1A1A1A] hover:bg-[#F3EEE3]"
        }`}
      >
        {t.common.switchToEn}
      </button>
      <button
        type="button"
        aria-pressed={locale === "bn"}
        onClick={() => setLocale("bn")}
        className={`cursor-pointer px-2.5 py-1.5 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C23A2A] ${
          locale === "bn"
            ? "bg-[#1A1A1A] text-[#FAF7F0]"
            : "bg-[#FAF7F0] text-[#1A1A1A] hover:bg-[#F3EEE3]"
        }`}
      >
        {t.common.switchToBn}
      </button>
    </div>
  );
}
