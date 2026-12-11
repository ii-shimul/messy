import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getUserActiveMesses, requireUser } from "@/lib/auth";
import { MessesClient, MessesHeader } from "./messes-client";

async function MessesContent() {
  const user = await requireUser();
  const messes = await getUserActiveMesses(user.id);
  if (messes.length > 0) {
    redirect("/");
  }

  return <MessesClient />;
}

export default function MessesPage() {
  return (
    <main className="min-h-dvh bg-[#F3EEE3]">
      <MessesHeader />

      <div className="mx-auto w-full max-w-2xl px-4 py-6">
        <Suspense
          fallback={
            <div className="space-y-4">
              <div className="h-40 border border-[#D6CFC0] bg-[#FAF7F0]" />
              <div className="h-44 border border-[#D6CFC0] bg-[#FAF7F0]" />
            </div>
          }
        >
          <MessesContent />
        </Suspense>
      </div>
    </main>
  );
}
