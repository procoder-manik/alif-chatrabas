"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { LogIn, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PasswordInput } from "@/components/password-input";
import { ROLE_CHOICES } from "@/lib/roles";
import { emailAuth, type AuthState } from "./actions";


export function LoginForm({
  next,
  configured,
  providers,
  initialMode = "signin",
}: {
  next: string;
  configured: boolean;
  providers: { google: boolean; facebook: boolean };
  initialMode?: "signin" | "signup";
}) {
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [state, action, pending] = useActionState<AuthState, FormData>(emailAuth, {});
  const [oauthError, setOauthError] = useState<string>();
  const [busy, setBusy] = useState<"google" | "facebook">();

  async function oauth(provider: "google" | "facebook") {
    if (!configured) return setOauthError("ডাটাবেস এখনো যুক্ত হয়নি, তাই লগইন করা যাচ্ছে না।");
    if (!providers[provider]) {
      // the button is always shown; until it is switched on in Supabase, say so instead of a broken page
      return setOauthError(`${provider === "google" ? "Google" : "Facebook"} দিয়ে লগইন এখনো চালু হয়নি — আপাতত ইমেইল ও পাসওয়ার্ড দিয়ে ${mode === "signup" ? "নিবন্ধন" : "লগইন"} করুন।`);
    }
    setBusy(provider);
    setOauthError(undefined);
    const { error } = await createClient().auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        ...(provider === "facebook" ? { scopes: "email" } : { queryParams: { prompt: "select_account" } }),
      },
    });
    if (error) {
      setBusy(undefined);
      setOauthError("এই মুহূর্তে লগইন করা যাচ্ছে না — একটু পরে আবার চেষ্টা করুন।");
    }
  }

  const error = state.error ?? oauthError;
  const signup = mode === "signup";
  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="লগইন বা নিবন্ধন" className="grid grid-cols-2 rounded-full bg-canvas p-1.5">
        {(["signin", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`flex h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold transition ${
              mode === m ? "bg-[linear-gradient(135deg,#2563eb,#0ea5e9)] text-white shadow-[0_6px_14px_-6px_rgb(37_99_235/0.8)]" : "text-ink-soft hover:text-ink"
            }`}
          >
            {m === "signin" ? <LogIn className="size-4" /> : <UserPlus className="size-4" />}
            {m === "signin" ? "লগইন" : "নিবন্ধন"}
          </button>
        ))}
      </div>

      <div>
        <h2 className="display text-2xl font-bold text-ink">{signup ? "নতুন অ্যাকাউন্ট খুলুন" : "আবার স্বাগতম"}</h2>
        <p className="mt-1 text-sm text-muted">
          {signup ? "অ্যাকাউন্ট খোলার পর তালিকা থেকে নিজের নাম বেছে নেবেন, অ্যাডমিন অনুমোদন দেবেন।" : "নিজের মিল, জমা, ব্যালেন্স আর দায়িত্ব দেখতে লগইন করুন।"}
        </p>
      </div>

      <form action={action} className="space-y-4">
        <input type="hidden" name="mode" value={mode} />
        <input type="hidden" name="next" value={next} />
        <label className="block">
          <span className="text-sm font-medium text-slate">ইমেইল</span>
          <input name="email" type="email" required autoComplete="email" className="field mt-1.5 h-11" placeholder="you@example.com" />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-slate">পাসওয়ার্ড</span>
          <PasswordInput
            name="password"
            required
            minLength={8}
            autoComplete={signup ? "new-password" : "current-password"}
            className="field mt-1.5 h-11"
            placeholder={signup ? "অন্তত ৮ অক্ষর" : undefined}
          />
        </label>
        {!signup && (
          <p className="-mt-2 text-right">
            <Link href="/forgot-password" className="text-sm font-medium text-brand-600 hover:underline">পাসওয়ার্ড ভুলে গেছেন?</Link>
          </p>
        )}
        {signup && (
          <label className="block">
            <span className="text-sm font-medium text-slate">মেসে আপনার দায়িত্ব</span>
            <select name="requested_role" defaultValue="" className="field mt-1.5 h-11">
              {ROLE_CHOICES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
            <span className="mt-1.5 block text-xs text-muted">বেশিরভাগ সদস্য ‘সাধারণ সদস্য’। দায়িত্ব বেছে নিলে অ্যাডমিন বা মনিটর অনুমোদন দেওয়ার পরই চালু হবে।</span>
          </label>
        )}

        {error && <p role="alert" className="rounded-xl bg-danger/5 px-3 py-2 text-sm text-danger">{error}</p>}
        {state.info && <p role="status" className="rounded-xl bg-emerald/10 px-3 py-2 text-sm text-emerald-600">{state.info}</p>}

        <button type="submit" disabled={pending} className="btn-primary h-12 w-full text-base">
          {pending ? <><span className="spinner" aria-hidden /> {signup ? "অ্যাকাউন্ট খোলা হচ্ছে…" : "লগইন হচ্ছে…"}</> : signup ? "অ্যাকাউন্ট খুলুন" : "লগইন করুন"}
        </button>
      </form>

      <p className="flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">অথবা</p>
      <div className="grid gap-3">
        <button type="button" disabled={!!busy} onClick={() => oauth("google")} className="btn-outline h-12 w-full gap-3 text-[0.95rem] font-semibold">
          {busy === "google" ? <span className="spinner" aria-hidden /> : <GoogleMark />} Google দিয়ে {signup ? "নিবন্ধন" : "লগইন"} করুন
        </button>
        <button type="button" disabled={!!busy} onClick={() => oauth("facebook")} className="btn-outline h-12 w-full gap-3 text-[0.95rem] font-semibold">
          {busy === "facebook" ? <span className="spinner" aria-hidden /> : <FacebookMark />} Facebook দিয়ে {signup ? "নিবন্ধন" : "লগইন"} করুন
        </button>
      </div>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.27c0-.82-.07-1.6-.2-2.36H12v4.47h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.57-5.17 3.57-8.73Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.9l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4.01-3.1Z" />
      <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.6 4.59 1.8l3.44-3.44A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.28 6.6l4.01 3.1C6.23 6.86 8.88 4.75 12 4.75Z" />
    </svg>
  );
}

function FacebookMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#1877F2" d="M24 12a12 12 0 1 0-13.88 11.85v-8.38H7.08V12h3.04V9.36c0-3 1.79-4.67 4.53-4.67 1.31 0 2.68.23 2.68.23v2.95h-1.51c-1.49 0-1.95.93-1.95 1.88V12h3.33l-.53 3.47h-2.8v8.38A12 12 0 0 0 24 12Z" />
    </svg>
  );
}
