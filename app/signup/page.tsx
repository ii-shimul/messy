import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getOptionalUser } from "@/lib/auth";
import { SignupFooter, SignupForm, SignupHeader } from "./signup-form";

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
        <SignupHeader />

        <Suspense
          fallback={
            <div className="h-72 border border-[#D6CFC0] bg-[#F3EEE3]" />
          }
        >
          <SignupGate />
        </Suspense>

        <SignupFooter />
      </div>
    </main>
  );
}
