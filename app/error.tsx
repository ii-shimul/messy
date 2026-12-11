"use client";

import Link from "next/link";
import { useLocale } from "@/components/language-provider";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useLocale();

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#F3EEE3] px-4 py-8">
      <section className="w-full max-w-md border-t-2 border-b border-x border-[#1A1A1A] bg-[#FAF7F0] p-6">
        <h1 className="font-serif text-xl font-bold text-[#1A1A1A]">
          {t.errors.globalTitle}
        </h1>
        <p className="mt-2 text-sm text-[#6B6B6B]">{t.errors.globalDesc}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => reset()}
            className="cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A]"
          >
            {t.errors.tryAgain}
          </button>
          <Link
            href="/"
            className="border border-[#1A1A1A] bg-[#FAF7F0] px-4 py-2 text-[11px] font-bold tracking-[0.08em] uppercase text-[#1A1A1A] hover:bg-[#F3EEE3]"
          >
            {t.common.backToDashboard}
          </Link>
        </div>
      </section>
    </main>
  );
}
