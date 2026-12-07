"use client";

import { useActionState } from "react";
import { acceptInviteAction, type AuthFormState } from "@/app/actions/auth";

export type InviteMode = "new-user" | "signed-in" | "existing-password";

export function InviteForm({
  token,
  messName,
  mode,
}: {
  token: string;
  messName: string;
  mode: InviteMode;
}) {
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
              New Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="At least 8 characters"
              className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2.5 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
            />
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
            >
              Confirm Password
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="Repeat password"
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
            Your Existing messy Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="Enter password to verify"
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2.5 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
          />
        </div>
      ) : (
        <p className="text-sm text-[#6B6B6B]">
          You are signed in as this account. Tap below to join{" "}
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
          ? "Joining..."
          : mode === "new-user"
            ? `Set password & join ${messName}`
            : `Accept & join ${messName}`}
      </button>
    </form>
  );
}
