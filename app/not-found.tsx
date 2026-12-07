import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#F3EEE3] px-4 py-8">
      <section className="w-full max-w-md border-t-2 border-b border-x border-[#1A1A1A] bg-[#FAF7F0] p-6">
        <h1 className="font-serif text-xl font-bold text-[#1A1A1A]">
          Page not found (404)
        </h1>
        <p className="mt-2 text-sm text-[#6B6B6B]">
          This route does not exist in your mess ledger.
        </p>
        <div className="mt-5">
          <Link
            href="/"
            className="inline-block border border-[#C23A2A] bg-[#C23A2A] px-4 py-2 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A]"
          >
            Back to Dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}
