"use client";

import { useActionState } from "react";
import { loginAction, type AuthFormState } from "@/app/actions/auth";

export function LoginForm() {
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
          Phone Number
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
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="Enter password"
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
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
