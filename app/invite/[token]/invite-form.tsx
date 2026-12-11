"use client";

import Link from "next/link";
import { useActionState } from "react";
import { acceptInviteAction, type AuthFormState } from "@/app/actions/auth";
import { useLocale } from "@/components/language-provider";
import { LanguageToggle } from "@/components/language-toggle";
import { toLocaleDigits } from "@/lib/i18n/format";

export type InviteMode = "new-user" | "signed-in" | "existing-password";

export function InvitePageHeader() {
  const { t } = useLocale();

  return (
    <div className="mb-5 border-b border-[#D6CFC0] pb-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-serif text-2xl font-bold tracking-[-0.015em] text-[#1A1A1A]">
          {t.invite.title}
        </h1>
        <LanguageToggle />
      </div>
      <p className="mt-1 text-sm text-[#6B6B6B]">{t.invite.subtitle}</p>
    </div>
  );
}

export function InviteInvalidState() {
  const { t } = useLocale();

  return (
    <div className="space-y-4">
      <p className="border border-[#B45309] bg-[#FEF3C7] px-3 py-2.5 text-sm text-[#B45309]">
        {t.invite.invalidOrExpired}
      </p>
      <Link
        href="/login"
        className="block w-full border border-[#1A1A1A] bg-[#FAF7F0] px-4 py-2.5 text-center text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] hover:bg-[#F3EEE3]"
      >
        {t.invite.backToLogin}
      </Link>
    </div>
  );
}

export function InviteSummaryBanner({
  messName,
  name,
  phoneLocal,
}: {
  messName: string;
  name: string;
  phoneLocal: string;
}) {
  const { locale, t } = useLocale();

  return (
    <div className="border border-[#D6CFC0] bg-[#F3EEE3] px-3.5 py-3 text-sm">
      <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#C23A2A]">
        {t.invite.invitedTo} {messName}
      </div>
      <p className="mt-1 font-bold text-[#1A1A1A]">{name}</p>
      <p className="font-mono text-xs text-[#6B6B6B] tabular-nums">
        {toLocaleDigits(phoneLocal, locale)}
      </p>
    </div>
  );
}

export function InviteForm({
  token,
  messName,
  mode,
}: {
  token: string;
  messName: string;
  mode: InviteMode;
}) {
  const { t } = useLocale();
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    acceptInviteAction,
    null
  );

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />

      {mode === "new-user" ? (
        <>
          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
            >
              {t.invite.newPassword}
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              placeholder={t.invite.atLeast8Chars}
              className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2.5 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
            />
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
            >
              {t.invite.confirmPassword}
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              placeholder={t.invite.repeatPassword}
              className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2.5 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
            />
          </div>
        </>
      ) : mode === "existing-password" ? (
        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            {t.invite.existingPassword}
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder={t.invite.verifyPasswordPlaceholder}
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2.5 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
          />
        </div>
      ) : (
        <p className="text-sm text-[#6B6B6B]">
          {t.invite.signedInHintPrefix}{" "}
          <span className="font-bold text-[#1A1A1A]">{messName}</span>.
        </p>
      )}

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
        {pending
          ? t.invite.joining
          : mode === "new-user"
            ? `${t.invite.setPasswordAndJoinPrefix} ${messName}`
            : `${t.invite.acceptAndJoinPrefix} ${messName}`}
      </button>
    </form>
  );
}
