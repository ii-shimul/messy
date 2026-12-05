import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getOptionalUser } from "@/lib/auth";
import { SignupForm } from "./signup-form";

async function SignupGate() {
  const user = await getOptionalUser();
  if (user) {
    redirect("/");
  }
  return <SignupForm />;
}

export default function SignupPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4 py-8 dark:bg-zinc-950">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Create your mess
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Start tracking meals, bazar, and bills with your roommates.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="h-72 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />
          }
        >
          <SignupGate />
        </Suspense>

        <p className="mt-5 text-center text-sm text-zinc-600 dark:text-zinc-400">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-zinc-900 underline underline-offset-4 hover:text-zinc-700 dark:text-zinc-100 dark:hover:text-zinc-300"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
