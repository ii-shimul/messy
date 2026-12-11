import { Suspense } from "react";
import { getUserActiveMesses, requireUser } from "@/lib/auth";
import { readActiveMessCookie } from "@/lib/session";
import { MessesClient, MessesHeader } from "./messes-client";

async function MessesContent() {
  const user = await requireUser();
  const [messes, cookieMessId] = await Promise.all([
    getUserActiveMesses(user.id),
    readActiveMessCookie(),
  ]);

  const activeMessId =
    (cookieMessId && messes.some((m) => m.messId === cookieMessId)
      ? cookieMessId
      : messes[0]?.messId) ?? null;

  return <MessesClient activeMessId={activeMessId} messes={messes} />;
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
