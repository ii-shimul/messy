import { Suspense } from "react";
import type { ReactNode } from "react";
import {
  AppHeader,
  BottomNavWithAlerts,
  PwaRuntimeSlot,
} from "@/components/app-shell";
import { BottomNav } from "@/components/bottom-nav";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#F3EEE3] text-[#1A1A1A]">
      <Suspense
        fallback={
          <header className="h-[78px] border-t-2 border-b border-[#1A1A1A] bg-[#FAF7F0]" />
        }
      >
        <AppHeader />
      </Suspense>

      <Suspense fallback={null}>
        <PwaRuntimeSlot />
      </Suspense>

      <main className="mx-auto w-full max-w-2xl px-4 py-5 pb-24">
        {children}
      </main>

      <Suspense fallback={<BottomNav unreadCount={0} />}>
        <BottomNavWithAlerts />
      </Suspense>
    </div>
  );
}
