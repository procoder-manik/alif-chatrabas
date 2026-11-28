"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer, isTop } from "@/lib/data/viewer";

const Handover = z.object({
  from_member_id: z.uuid("কে দিচ্ছেন বেছে নিন"),
  to_member_id: z.uuid("কাকে দিচ্ছেন বেছে নিন"),
  handover_date: z.iso.date("তারিখ দিন"),
  system_balance: z.coerce.number(),
  handed_amount: z.coerce.number().min(0, "টাকার পরিমাণ লিখুন"),
  note: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(300).optional()),
});

export async function addHandover(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !(isTop(viewer) || viewer.roles.includes("meal_manager"))) return { error: "শুধু অ্যাডমিন, মনিটর বা মিল ম্যানেজার।" };
  const parsed = Handover.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.from_member_id === d.to_member_id) return { error: "একই জনকে হস্তান্তর করা যায় না।" };
  if (!isTop(viewer) && d.from_member_id !== viewer.memberId) return { error: "মিল ম্যানেজার শুধু নিজের হাতের টাকা হস্তান্তর লিখতে পারেন।" };
  const supabase = (await createClient())!;
  // `difference` is a generated column (handed − system balance)
  const { error } = await supabase.from("cash_handovers").insert({ ...d, note: d.note ?? null });
  if (error) return { error: error.code === "42501" ? "এই হস্তান্তর লেখার অনুমতি নেই।" : error.message };
  revalidatePath("/dashboard/cashbook");
  return { ok: true, message: "হস্তান্তর লেখা হয়েছে" };
}

export async function verifyHandover(id: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isTop(viewer)) return { error: "শুধু অ্যাডমিন বা মেস মনিটর যাচাই করতে পারেন।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.from("cash_handovers").update({ verified_by: viewer.memberId, verified_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/cashbook");
  return { ok: true };
}
