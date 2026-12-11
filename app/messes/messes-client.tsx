"use client";

import { useActionState } from "react";
import { createMessAction, type CreateMessState } from "@/app/actions/messes";
import { useLocale } from "@/components/language-provider";
import { LanguageToggle } from "@/components/language-toggle";
import { LogoutButton } from "@/components/logout-button";
import { useOnlineStatus } from "@/components/pwa-runtime";

export function MessesHeader() {
  const { t } = useLocale();

  return (
    <header className="border-t-2 border-b border-[#1A1A1A] bg-[#FAF7F0]">
      <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 py-4">
        <div>
          <h1 className="font-serif text-xl font-bold text-[#1A1A1A]">
            {t.messes.heading}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LanguageToggle />
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}

export function MessesClient() {
  const { t } = useLocale();
  const isOnline = useOnlineStatus();
  const [state, createAction, creating] = useActionState<
    CreateMessState,
    FormData
  >(createMessAction, null);

  return (
    <div className="space-y-6">
      <section className="border border-[#D6CFC0] bg-[#FAF7F0] p-5">
        <p className="text-sm text-[#6B6B6B]">{t.messes.empty}</p>
      </section>

      <section className="border border-[#1A1A1A] bg-[#FAF7F0] p-5">
        <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
          {t.messes.createNewMess}
        </h2>

        <form action={createAction} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="new-mess-name"
              className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
            >
              {t.messes.messName}
            </label>
            <input
              id="new-mess-name"
              name="name"
              type="text"
              required
              minLength={2}
              placeholder={t.messes.messNamePlaceholder}
              className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
            />
          </div>

          {state?.error ? (
            <p
              role="alert"
              className="border border-[#C23A2A] bg-[#F9ECEA] px-3 py-2 text-sm text-[#C23A2A]"
            >
              {state.error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={creating || !isOnline}
            className="w-full cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] transition-colors hover:border-[#1A1A1A] hover:bg-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A] disabled:opacity-60 sm:w-auto"
          >
            {!isOnline
              ? t.common.offline
              : creating
                ? t.messes.creating
                : t.messes.createMess}
          </button>
        </form>
      </section>
    </div>
  );
}
