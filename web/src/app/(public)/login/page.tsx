import { Suspense } from "react";
import { Loading } from "@/components/loading";
import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "লগইন" };

async function LoginContent({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const safeNext = next?.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  return (
    <main className="mx-auto grid max-w-5xl gap-12 px-4 py-14 md:grid-cols-2 md:items-start">
      <div>
        <h1 className="display text-5xl font-bold text-ink">লগইন</h1>
        <p className="mt-4 max-w-sm text-lg leading-relaxed text-muted">
          নিজের মিল, জমা, ব্যালেন্স আর দায়িত্ব দেখতে লগইন করুন। মেসের খাতায় যে ইমেইল দেওয়া আছে সেটি দিয়েই ঢুকুন — তাহলে
          আপনার হিসাব নিজে থেকেই যুক্ত হবে।
        </p>
        {!isSupabaseConfigured && (
          <p className="mt-6 rounded-card bg-highlight px-4 py-3 text-sm">
            ডাটাবেস এখনো যুক্ত হয়নি, তাই লগইন কাজ করবে না।{" "}
            <Link href="/dashboard" className="font-semibold text-ink underline underline-offset-4">
              ডেমো ড্যাশবোর্ড দেখুন
            </Link>
          </p>
        )}
      </div>
      <div className="rounded-card border border-rule bg-sheet p-6 sm:p-8">
        <LoginForm next={safeNext} configured={isSupabaseConfigured} />
      </div>
    </main>
  );
}

export default function LoginPage(props: Parameters<typeof LoginContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <LoginContent {...props} />
    </Suspense>
  );
}
