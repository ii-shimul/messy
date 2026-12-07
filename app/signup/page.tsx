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
    <main className="flex min-h-dvh items-center justify-center bg-[#F3EEE3] px-4 py-8">
      <div className="w-full max-w-sm border border-[#1A1A1A] border-t-2 bg-[#FAF7F0] p-6">
        <div className="mb-6 border-b border-[#D6CFC0] pb-4">
          <h1 className="font-serif text-2xl font-bold tracking-[-0.015em] text-[#1A1A1A]">
            Create your mess
          </h1>
          <p className="mt-1 text-sm text-[#6B6B6B]">
            Start tracking meals, bazar, and bills with your roommates.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="h-72 border border-[#D6CFC0] bg-[#F3EEE3]" />
          }
        >
          <SignupGate />
        </Suspense>

        <p className="mt-5 border-t border-[#D6CFC0] pt-4 text-center text-sm text-[#6B6B6B]">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-bold text-[#C23A2A] underline underline-offset-4 hover:text-[#1A1A1A]"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
