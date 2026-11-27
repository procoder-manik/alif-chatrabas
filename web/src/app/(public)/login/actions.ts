"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; info?: string };

const Credentials = z.object({
  email: z.email("সঠিক ইমেইল লিখুন"),
  password: z.string().min(8, "পাসওয়ার্ড অন্তত ৮ অক্ষরের হতে হবে"),
  mode: z.enum(["signin", "signup"]),
  next: z.string().startsWith("/").default("/dashboard"),
});

export async function emailAuth(_prev: AuthState, form: FormData): Promise<AuthState> {
  const parsed = Credentials.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  if (!supabase) return { error: "ডাটাবেস এখনো যুক্ত হয়নি, তাই লগইন করা যাচ্ছে না।" };

  const { email, password, mode, next } = parsed.data;
  if (mode === "signup") {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=${next}` },
    });
    if (error) return { error: error.message };
    return { info: "ইমেইলে একটি লিংক পাঠানো হয়েছে। লিংকে ক্লিক করলে অ্যাকাউন্ট চালু হবে।" };
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "ইমেইল বা পাসওয়ার্ড মেলেনি।" };
  redirect(next);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase?.auth.signOut();
  redirect("/");
}
