import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAnonClient } from "@/lib/supabase/anon";

export type MessRule = { id: string; order: number; textBn: string; textEn: string | null; active: boolean };

/** The poster on the mess wall (docs/mess-rules.md) — used until the database is connected. */
export const POSTER_RULES = [
  "উন্নয়ন ফি ১,০০০ (এক হাজার) টাকা, যা অফেরতযোগ্য।",
  "মেসে উঠার পর কমপক্ষে ৩ (তিন) মাস থাকিতে হবে।",
  "মেসে উঠার পরের মাসে ম্যানেজারি করিতে হবে।",
  "ম্যানেজারি করতে না চাইলে অতিরিক্ত একজনকে নিয়োগ করিতে হবে (যদি কেউ টাকার বিনিময়ে ইচ্ছা পোষণ করেন)।",
  "বাজার বাধ্যতামূলক করিতে হবে (না করিলে ১০০ টাকা জরিমানা)।",
  "মাস শেষের এক দিন আগে মিটিং করিতে হবে।",
  "ম্যানেজারকে অবশ্যই মিটিং এ উপস্থিত থাকিতে হবে।",
  "ইচ্ছাকৃতভাবে মিটিং এ উপস্থিত না থাকিলে ১০০ টাকা জরিমানা।",
  "১০ তারিখের মধ্যে মিলে ১,০০০ টাকা ও ২০ তারিখের মধ্যে ২,২০০ টাকা জমা না করিলে ৫০ টাকা জরিমানা।",
  "মিলে টাকা জমা না থাকিলে ম্যানেজার মিল বন্ধ করিতে বাধ্য হবেন।",
  "নির্ধারিত তারিখে বাথরুম পরিষ্কার না করিলে ৫০ টাকা জরিমানা।",
  "ম্যানেজারকে অবশ্যই চাউলের ভালো মন্দ দেখে নিতে হবে।",
  "মেসের ভেতর ধূমপান সম্পূর্ণ ভাবে নিষিদ্ধ।",
];

export async function getRules({ includeInactive = false } = {}): Promise<{ demo: boolean; rules: MessRule[] }> {
  const supabase = await createClient();
  if (!supabase) {
    return {
      demo: true,
      rules: POSTER_RULES.map((textBn, i) => ({ id: `demo-${i + 1}`, order: i + 1, textBn, textEn: null, active: true })),
    };
  }
  let query = supabase.from("mess_rules").select("id, sort_order, text_bn, text_en, is_active").order("sort_order");
  if (!includeInactive) query = query.eq("is_active", true);
  const { data, error } = await query;
  if (error) throw error;
  return {
    demo: false,
    rules: (data ?? []).map((r) => ({ id: r.id, order: r.sort_order, textBn: r.text_bn, textEn: r.text_en, active: r.is_active })),
  };
}

/** Active rules for the website — cached and shared by all visitors. */
export async function getPublicRules(): Promise<{ demo: boolean; rules: MessRule[] }> {
  "use cache";
  cacheLife("minutes");
  cacheTag("public");
  const supabase = createAnonClient();
  if (!supabase) {
    return { demo: true, rules: POSTER_RULES.map((textBn, i) => ({ id: `demo-${i + 1}`, order: i + 1, textBn, textEn: null, active: true })) };
  }
  const { data } = await supabase.from("mess_rules").select("id, sort_order, text_bn, text_en, is_active").eq("is_active", true).order("sort_order");
  return { demo: false, rules: (data ?? []).map((r) => ({ id: r.id, order: r.sort_order, textBn: r.text_bn, textEn: r.text_en, active: r.is_active })) };
}
