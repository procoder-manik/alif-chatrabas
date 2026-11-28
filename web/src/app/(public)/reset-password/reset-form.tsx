"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PasswordInput } from "@/components/password-input";

/** Reached from the e-mailed link: /auth/callback has signed the person in, now they choose a new password. */
export function ResetForm() {
  const router = useRouter();
  const [ready, setReady] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();

  useEffect(() => {
    createClient().auth.getSession().then(({ data }) => setReady(Boolean(data.session)));
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const pass = String(f.get("password") ?? "");
    if (pass.length < 8) return setErr("পাসওয়ার্ড অন্তত ৮ অক্ষরের দিন।");
    if (pass !== String(f.get("confirm") ?? "")) return setErr("দুটো পাসওয়ার্ড মেলেনি।");
    setBusy(true);
    setErr(undefined);
    const { error } = await createClient().auth.updateUser({ password: pass });
    setBusy(false);
    if (error) {
      setErr(/different|same/i.test(error.message) ? "আগের পাসওয়ার্ড থেকে আলাদা পাসওয়ার্ড দিন।" : /weak|short/i.test(error.message) ? "আরো শক্ত পাসওয়ার্ড দিন।" : "পাসওয়ার্ড বদলানো যায়নি — রিসেট লিংক আবার পাঠিয়ে চেষ্টা করুন।");
      return;
    }
    router.replace("/dashboard");
  }

  if (ready === false)
    return (
      <div className="text-center">
        <h1 className="display text-2xl font-bold text-ink">লিংকের মেয়াদ শেষ</h1>
        <p className="mt-2 text-ink-soft">রিসেট লিংক একবারই কাজ করে, আর কিছুক্ষণ পর মেয়াদ শেষ হয়। নতুন লিংক পাঠান।</p>
        <Link href="/forgot-password" className="btn-primary mt-6 h-11 px-6">নতুন লিংক পাঠান</Link>
      </div>
    );

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <span className="tex tex-blue flex size-14 items-center justify-center rounded-2xl"><KeyRound className="size-7" /></span>
        <h1 className="display mt-5 text-2xl font-bold text-ink">নতুন পাসওয়ার্ড দিন</h1>
        <p className="mt-1 text-sm text-muted">এরপর থেকে এই পাসওয়ার্ড দিয়ে লগইন করবেন।</p>
      </div>
      <label className="block">
        <span className="text-sm font-medium text-slate">নতুন পাসওয়ার্ড</span>
        <PasswordInput name="password" required minLength={8} autoComplete="new-password" className="field mt-1.5 h-11" placeholder="অন্তত ৮ অক্ষর" />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-slate">আবার লিখুন</span>
        <PasswordInput name="confirm" required minLength={8} autoComplete="new-password" className="field mt-1.5 h-11" />
      </label>
      {err && <p role="alert" className="rounded-xl bg-danger/5 px-3 py-2 text-sm text-danger">{err}</p>}
      <button type="submit" disabled={busy || ready === undefined} className="btn-primary h-12 w-full text-base">
        {busy ? <><span className="spinner" aria-hidden /> সংরক্ষণ হচ্ছে…</> : "পাসওয়ার্ড সংরক্ষণ করুন"}
      </button>
    </form>
  );
}
