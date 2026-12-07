import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getOptionalUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

async function LoginGate() {
  const user = await getOptionalUser();
  if (user) {
    redirect("/");
  }
  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#F3EEE3] px-4 py-8">
      <div className="w-full max-w-sm border border-[#1A1A1A] border-t-2 bg-[#FAF7F0] p-6">
        <div className="mb-6 border-b border-[#D6CFC0] pb-4">
          <h1 className="font-serif text-2xl font-bold tracking-[-0.015em] text-[#1A1A1A]">
            messy
          </h1>
          <p className="mt-1 text-sm text-[#6B6B6B]">
            Sign in with your Bangladesh phone number.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="h-48 border border-[#D6CFC0] bg-[#F3EEE3]" />
          }
        >
          <LoginGate />
        </Suspense>

        <p className="mt-5 border-t border-[#D6CFC0] pt-4 text-center text-sm text-[#6B6B6B]">
          New here?{" "}
          <Link
            href="/signup"
            className="font-bold text-[#C23A2A] underline underline-offset-4 hover:text-[#1A1A1A]"
          >
            Create a mess
          </Link>
        </p>
      </div>
    </main>
  );
}
