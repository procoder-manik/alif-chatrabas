import type { Metadata } from "next";
import Link from "next/link";
import { Home, SearchX } from "lucide-react";

export const metadata: Metadata = { title: "পাতা পাওয়া যায়নি" };

export default function NotFound() {
  return (
    <main className="flex min-h-[70dvh] items-center justify-center px-4 py-16">
      <div className="w-full max-w-md text-center">
        <span className="tex tex-blue mx-auto flex size-20 items-center justify-center rounded-3xl">
          <SearchX className="size-9" />
        </span>
        <p className="display mt-6 text-6xl font-extrabold text-ink">৪০৪</p>
        <h1 className="display mt-2 text-2xl font-bold text-ink">পাতাটি খুঁজে পাওয়া যায়নি</h1>
        <p className="mt-2 text-ink-soft">লিংকটি ভুল হতে পারে, অথবা পাতাটি সরিয়ে ফেলা হয়েছে।</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-primary h-11 px-6"><Home className="size-4" /> হোমে ফিরে যান</Link>
          <Link href="/dashboard" className="btn-outline h-11 px-6">ড্যাশবোর্ড</Link>
        </div>
      </div>
    </main>
  );
}
