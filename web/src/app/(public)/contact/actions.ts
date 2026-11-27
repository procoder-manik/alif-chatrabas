"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type ApplyState = { ok?: boolean; error?: string };

const Application = z.object({
  full_name: z.string().trim().min(2, "নাম লিখুন"),
  phone: z.string().trim().regex(/^(\+?88)?01\d{9}$/, "সঠিক মোবাইল নম্বর লিখুন (01XXXXXXXXX)"),
  whatsapp: z.string().trim().optional(),
  email: z.union([z.email("সঠিক ইমেইল লিখুন"), z.literal("")]).optional(),
  home_address: z.string().trim().optional(),
  intended_join: z.union([z.iso.date(), z.literal("")]).optional(),
  message: z.string().trim().max(1000).optional(),
  website: z.string().max(0).optional(), // honeypot: bots fill it, people don't see it
});

export async function applyForSeat(_prev: ApplyState, form: FormData): Promise<ApplyState> {
  const parsed = Application.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  if (!supabase) return { error: "ডাটাবেস এখনো যুক্ত হয়নি, তাই আবেদন জমা হচ্ছে না। ফোনে যোগাযোগ করুন।" };

  const d = parsed.data;
  const { error } = await supabase.from("membership_applications").insert({
    full_name: d.full_name,
    phone: d.phone,
    whatsapp: d.whatsapp || null,
    email: d.email || null,
    home_address: d.home_address || null,
    intended_join: d.intended_join || null,
    message: d.message || null,
  });
  if (error) return { error: "আবেদন জমা হয়নি, একটু পরে আবার চেষ্টা করুন।" };
  return { ok: true };
}
