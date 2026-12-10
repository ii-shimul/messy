import Link from "next/link";
import { ReloadButton } from "@/components/reload-button";

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#F3EEE3] px-4 py-8">
      <section className="w-full max-w-md border border-[#1A1A1A] border-t-2 bg-[#FAF7F0] p-6">
        <h1 className="font-serif text-xl font-bold text-[#1A1A1A]">
          Offline
        </h1>
        <p className="mt-2 text-sm text-[#6B6B6B]">
          This screen is not cached on your device yet. Reconnect or open a
          previously visited tab.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <ReloadButton />
          <Link
            href="/"
            className="border border-[#1A1A1A] bg-[#FAF7F0] px-4 py-2 text-[11px] font-bold tracking-[0.08em] uppercase text-[#1A1A1A] hover:bg-[#F3EEE3]"
          >
            Dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}
