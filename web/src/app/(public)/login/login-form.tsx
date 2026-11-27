"use client";

import { useActionState, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { emailAuth, type AuthState } from "./actions";

export function LoginForm({ next, configured }: { next: string; configured: boolean }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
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
  return (
    <div className="space-y-6">
      <div className="grid gap-3">
        <button type="button" onClick={() => oauth("google")} className="btn-outline">
          Google দিয়ে লগইন
        </button>
        <button type="button" onClick={() => oauth("facebook")} className="btn-outline">
          Facebook দিয়ে লগইন
        </button>
      </div>

      <p className="flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-rule after:h-px after:flex-1 after:bg-rule">
        অথবা ইমেইল দিয়ে
      </p>

      <form action={action} className="space-y-4">
        <input type="hidden" name="mode" value={mode} />
        <input type="hidden" name="next" value={next} />
        <label className="block">
          <span className="text-sm font-medium">
            ইমেইল
          </span>
          <input name="email" type="email" required autoComplete="email" className="field mt-1" />
        </label>
        <label className="block">
          <span className="text-sm font-medium">
            পাসওয়ার্ড
          </span>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            className="field mt-1"
          />
        </label>

        {error && (
          <p role="alert" className="text-sm text-due">
            {error}
          </p>
        )}
        {state.info && (
          <p role="status" className="text-sm text-credit">
            {state.info}
          </p>
        )}

        <button type="submit" disabled={pending} className="btn-primary w-full">
          {pending ? "অপেক্ষা করুন…" : mode === "signin" ? "লগইন করুন" : "অ্যাকাউন্ট খুলুন"}
        </button>
      </form>

      <p className="text-sm text-muted">
        {mode === "signin" ? "প্রথমবার? " : "অ্যাকাউন্ট আছে? "}
        <button
          type="button"
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          className="font-semibold text-ink underline underline-offset-4"
        >
          {mode === "signin" ? "অ্যাকাউন্ট খুলুন" : "লগইন করুন"}
        </button>
      </p>
    </div>
  );
}
