"use client";

import { useActionState, useState } from "react";
import { LogIn, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ROLE_CHOICES } from "@/lib/roles";
import { emailAuth, type AuthState } from "./actions";


export function LoginForm({ next, configured, initialMode = "signin" }: { next: string; configured: boolean; initialMode?: "signin" | "signup" }) {
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [state, action, pending] = useActionState<AuthState, FormData>(emailAuth, {});
  const [oauthError, setOauthError] = useState<string>();

  async function oauth(provider: "google" | "facebook") {
    if (!configured) return setOauthError("ডাটাবেস এখনো যুক্ত হয়নি, তাই লগইন করা যাচ্ছে না।");
    const { error } = await createClient().auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) setOauthError(error.message);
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
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={signup ? "new-password" : "current-password"}
            className="field mt-1.5 h-11"
            placeholder={signup ? "অন্তত ৮ অক্ষর" : undefined}
          />
        </label>
        {signup && (
          <fieldset>
            <legend className="text-sm font-medium text-slate">আপনি মেসে কোন দায়িত্বে আছেন?</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {ROLE_CHOICES.map((r, i) => (
                <label key={r.value} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-white px-3 py-2.5 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-50 has-[:checked]:font-semibold has-[:checked]:text-brand-600">
                  <input type="radio" name="requested_role" value={r.value} defaultChecked={i === 0} className="accent-[#2563eb]" />
                  {r.label}
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">বেশিরভাগ সদস্য ‘সাধারণ সদস্য’। দায়িত্ব বেছে নিলে অ্যাডমিন অনুমোদন দেওয়ার পরই সেটি চালু হবে; পরে প্রোফাইল থেকেও বদলানোর অনুরোধ করা যাবে।</p>
          </fieldset>
        )}

        {error && <p role="alert" className="rounded-xl bg-danger/5 px-3 py-2 text-sm text-danger">{error}</p>}
        {state.info && <p role="status" className="rounded-xl bg-emerald/10 px-3 py-2 text-sm text-emerald-600">{state.info}</p>}

        <button type="submit" disabled={pending} className="btn-primary h-12 w-full text-base">
          {pending ? "অপেক্ষা করুন…" : signup ? "অ্যাকাউন্ট খুলুন" : "লগইন করুন"}
        </button>
      </form>

      <p className="flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">অথবা</p>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => oauth("google")} className="btn-outline h-11">Google</button>
        <button type="button" onClick={() => oauth("facebook")} className="btn-outline h-11">Facebook</button>
      </div>
    </div>
  );
}
