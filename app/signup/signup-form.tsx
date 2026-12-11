"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signupAction, type AuthFormState } from "@/app/actions/auth";
import { useLocale } from "@/components/language-provider";
import { LanguageToggle } from "@/components/language-toggle";

export function SignupHeader() {
  const { t } = useLocale();

  return (
    <div className="mb-6 border-b border-[#D6CFC0] pb-4">
      <div className="flex items-start justify-between gap-2">
        <h1 className="font-serif text-2xl font-bold tracking-[-0.015em] text-[#1A1A1A]">
          {t.auth.signupTitle}
        </h1>
        <LanguageToggle />
      </div>
      <p className="mt-1 text-sm text-[#6B6B6B]">{t.auth.signupSubtitle}</p>
    </div>
  );
}

export function SignupFooter() {
  const { t } = useLocale();

  return (
    <p className="mt-5 border-t border-[#D6CFC0] pt-4 text-center text-sm text-[#6B6B6B]">
      {t.auth.alreadyHaveAccount}{" "}
      <Link
        href="/login"
        className="font-bold text-[#C23A2A] underline underline-offset-4 hover:text-[#1A1A1A]"
      >
        {t.auth.signIn}
      </Link>
    </p>
  );
}

export function SignupForm() {
  const { t } = useLocale();
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    signupAction,
    null
  );

  return (
    <form action={action} className="space-y-4">
      <div>
        <label
          htmlFor="name"
          className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
        >
          {t.auth.yourName}
        </label>
        <input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          required
          minLength={2}
          placeholder={t.auth.namePlaceholder}
          className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2.5 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
        />
      </div>

      <div>
        <label
          htmlFor="phone"
          className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
        >
          {t.auth.bdPhone}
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
          htmlFor="messName"
          className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
        >
          {t.auth.messName}
        </label>
        <input
          id="messName"
          name="messName"
          type="text"
          required
          minLength={2}
          placeholder={t.auth.messPlaceholder}
          className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2.5 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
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
          autoComplete="new-password"
          required
          minLength={8}
          placeholder={t.auth.atLeast8Chars}
          className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2.5 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
        />
      </div>

      <div>
        <label
          htmlFor="confirmPassword"
          className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
        >
          {t.auth.confirmPassword}
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          placeholder={t.auth.repeatPassword}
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
        {pending ? t.auth.creatingMess : t.auth.signUpAndCreate}
      </button>
    </form>
  );
}
