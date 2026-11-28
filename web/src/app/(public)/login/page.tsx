import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Loading } from "@/components/loading";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthProviders } from "@/lib/data/auth-providers";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "লগইন" };

const POINTS = [
  "নিজের মিল, জমা আর মাস শেষের ব্যালেন্স",
  "বাজার ও টয়লেট পরিষ্কারের দায়িত্বের নোটিশ",
  "প্রোফাইল ছবি, যোগাযোগ ও সোশ্যাল লিংক",
  "ম্যানেজারদের জন্য মিল, বাজার ও হিসাবের খাতা",
];

async function LoginContent({ searchParams }: { searchParams: Promise<{ next?: string; mode?: string; error?: string }> }) {
  const [{ next, mode, error }, providers] = await Promise.all([searchParams, getAuthProviders()]);
  const safeNext = next?.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:py-12 lg:grid-cols-[1.05fr_1fr] lg:items-stretch">
      <section className="rounded-[2rem] border border-white bg-white p-6 shadow-[var(--shadow-soft)] sm:p-10">
        <h1 className="sr-only">লগইন ও নিবন্ধন</h1>
        {!isSupabaseConfigured && (
          <p className="mb-6 rounded-xl bg-highlight px-4 py-3 text-sm">
            ডাটাবেস এখনো যুক্ত হয়নি, তাই লগইন কাজ করবে না।{" "}
            <Link href="/dashboard" className="font-semibold text-ink underline underline-offset-4">ডেমো ড্যাশবোর্ড দেখুন</Link>
          </p>
        )}
        {error && (
          <p role="alert" className="mb-6 rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">
            লগইন শেষ করা যায়নি — লিংকের মেয়াদ শেষ হতে পারে বা অনুমতি দেওয়া হয়নি। আবার চেষ্টা করুন।
          </p>
        )}
        <LoginForm next={safeNext} configured={isSupabaseConfigured} providers={providers} initialMode={mode === "signup" ? "signup" : "signin"} />
      </section>
      <section className="tex tex-blue flex flex-col justify-between rounded-[2rem] p-8 sm:p-10">
        <div>
          <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold ring-1 ring-white/30">সদস্যদের পোর্টাল</span>
          <h2 className="display mt-6 text-3xl font-extrabold sm:text-5xl">মেসের খাতা, এখন আপনার হাতে</h2>
          <ul className="mt-8 space-y-3">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-3 text-white/90"><CheckCircle2 className="mt-0.5 size-5 shrink-0" /> {p}</li>
            ))}
          </ul>
        </div>
        <p className="mt-10 text-sm text-white/75">মেসের খাতায় যে ইমেইল দেওয়া আছে সেটি দিয়ে ঢুকলে হিসাব নিজে থেকেই যুক্ত হবে।</p>
      </section>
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
