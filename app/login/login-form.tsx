"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, type AuthFormState } from "@/app/actions/auth";
import { useLocale } from "@/components/language-provider";
import { LanguageToggle } from "@/components/language-toggle";

export function LoginHeader() {
  const { t } = useLocale();

  return (
    <div className="mb-6 border-b border-[#D6CFC0] pb-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-serif text-2xl font-bold tracking-[-0.015em] text-[#1A1A1A]">
          {t.common.appName}
        </h1>
        <LanguageToggle />
      </div>
      <p className="mt-1 text-sm text-[#6B6B6B]">{t.auth.loginSubtitle}</p>
    </div>
  );
}

export function LoginFooter() {
  const { t } = useLocale();

  return (
    <p className="mt-5 border-t border-[#D6CFC0] pt-4 text-center text-sm text-[#6B6B6B]">
      {t.auth.newHere}{" "}
      <Link
        href="/signup"
        className="font-bold text-[#C23A2A] underline underline-offset-4 hover:text-[#1A1A1A]"
      >
        {t.auth.createAMess}
      </Link>
    </p>
  );
}

export function LoginForm() {
  const { t } = useLocale();
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    loginAction,
    null
  );

  return (
    <form action={action} className="space-y-4">
      <div>
        <label
          htmlFor="phone"
          className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
        >
          {t.auth.phoneNumber}
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          placeholder="01712345678"
          className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2.5 font-mono text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
        />
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
        >
          {t.auth.password}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder={t.auth.enterPasswordPlaceholder}
          className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2.5 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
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
        disabled={pending}
        className="w-full cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-3 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] transition-colors hover:border-[#1A1A1A] hover:bg-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A] disabled:opacity-60"
      >
        {pending ? t.auth.signingIn : t.auth.signIn}
      </button>
    </form>
  );
}
