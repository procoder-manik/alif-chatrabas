"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { REQUESTABLE_ROLES } from "@/lib/roles";

const Req = z.object({
  member_id: z.uuid("তালিকা থেকে আপনার নাম বেছে নিন"),
  note: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(200).optional()),
  requested_role: z.preprocess((v) => (v === "" ? undefined : v), z.enum(REQUESTABLE_ROLES).optional()),
});

const MSG: Record<string, string> = {
  "already linked": "আপনার লগইন ইতোমধ্যে একটি প্রোফাইলের সঙ্গে যুক্ত।",
  "profile already taken": "এই নামের প্রোফাইল অন্য কেউ যুক্ত করে ফেলেছেন — অ্যাডমিনকে জানান।",
};

export async function requestLink(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const parsed = Req.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  if (!supabase) return { error: "ডাটাবেস এখনো যুক্ত হয়নি।" };
  const { error } = await supabase.rpc("request_member_link", { p_member: parsed.data.member_id, p_note: parsed.data.note ?? null, p_role: parsed.data.requested_role ?? null } as never);
  if (error) return { error: MSG[error.message] ?? error.message };
  revalidatePath("/pending");
  return { ok: true, message: "অনুরোধ পাঠানো হয়েছে" };
}
