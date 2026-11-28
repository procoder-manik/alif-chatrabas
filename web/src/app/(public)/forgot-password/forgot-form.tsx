"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function ForgotForm() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string>();
  const [err, setErr] = useState<string>();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!email) return;
    setBusy(true);
    setErr(undefined);
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setBusy(false);
    // Same message whether or not the address exists, so nobody can probe for accounts.
    if (error && !/not found|user/i.test(error.message)) {
      setErr(/rate|seconds|limit/i.test(error.message) ? "একটু আগে পাঠানো হয়েছে — এক মিনিট পর আবার চেষ্টা করুন।" : "এই মুহূর্তে পাঠানো যাচ্ছে না — একটু পরে আবার চেষ্টা করুন।");
      return;
    }
    setSent(email);
  }

  if (sent)
    return (
      <div className="text-center">
        <span className="tex tex-green mx-auto flex size-16 items-center justify-center rounded-2xl"><MailCheck className="size-8" /></span>
        <h1 className="display mt-5 text-2xl font-bold text-ink">ইমেইল দেখুন</h1>
        <p className="mt-2 text-ink-soft">
          <b>{sent}</b>-এ এই ঠিকানায় অ্যাকাউন্ট থাকলে পাসওয়ার্ড বদলানোর একটা লিংক গেছে। লিংকে চেপে নতুন পাসওয়ার্ড দিন।
        </p>
        <p className="mt-3 text-sm text-muted">কয়েক মিনিটে না এলে Spam ফোল্ডারও দেখুন।</p>
        <Link href="/login" className="btn-outline mt-6 h-11 px-6"><ArrowLeft className="size-4" /> লগইনে ফিরে যান</Link>
      </div>
    );

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <span className="tex tex-blue flex size-14 items-center justify-center rounded-2xl"><KeyRound className="size-7" /></span>
        <h1 className="display mt-5 text-2xl font-bold text-ink">পাসওয়ার্ড ভুলে গেছেন?</h1>
        <p className="mt-1 text-sm text-muted">অ্যাকাউন্টের ইমেইল দিন — নতুন পাসওয়ার্ড দেওয়ার লিংক পাঠানো হবে।</p>
      </div>
      <label className="block">
        <span className="text-sm font-medium text-slate">ইমেইল</span>
        <input name="email" type="email" required autoComplete="email" className="field mt-1.5 h-11" placeholder="you@example.com" />
      </label>
      {err && <p role="alert" className="rounded-xl bg-danger/5 px-3 py-2 text-sm text-danger">{err}</p>}
      <button type="submit" disabled={busy} className="btn-primary h-12 w-full text-base">
        {busy ? <><span className="spinner" aria-hidden /> পাঠানো হচ্ছে…</> : "রিসেট লিংক পাঠান"}
      </button>
      <p className="text-center text-sm">
        <Link href="/login" className="font-medium text-brand-600 hover:underline">লগইনে ফিরে যান</Link>
      </p>
      <p className="text-center text-xs text-muted">Google বা Facebook দিয়ে অ্যাকাউন্ট খুলে থাকলে পাসওয়ার্ড লাগে না — সেই বাটনেই লগইন করুন।</p>
    </form>
  );
}
