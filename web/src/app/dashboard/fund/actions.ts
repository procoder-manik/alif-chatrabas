"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer, isTop } from "@/lib/data/viewer";

async function keeper() {
  const viewer = await getViewer();
  if (viewer.demo || !(isTop(viewer) || viewer.roles.includes("dev_manager"))) return null;
  return { viewer, supabase: (await createClient())! };
}
const NO = { error: "শুধু অ্যাডমিন, মেস মনিটর বা উন্নয়ন ম্যানেজার ফান্ডের হিসাব লিখতে পারেন।" };

const Txn = z.object({
  kind: z.enum(["fee", "contribution", "expense", "adjustment"]),
  txn_date: z.iso.date("তারিখ দিন"),
  member_id: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
  amount: z.coerce.number().refine((n) => n !== 0, "টাকার পরিমাণ লিখুন"),
  description: z.string().trim().min(2, "বিবরণ লিখুন").max(300),
});

export async function addFundTxn(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const k = await keeper();
  if (!k) return NO;
  const parsed = Txn.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.kind !== "adjustment" && d.amount < 0) return { error: "টাকার পরিমাণ ধনাত্মক দিন (খরচ নিজে থেকেই বিয়োগ হবে)।" };
  const { error } = await k.supabase.from("dev_fund_txns").insert({
    kind: d.kind, txn_date: d.txn_date, member_id: d.member_id ?? null, amount: d.amount, description: d.description, recorded_by: k.viewer.memberId,
  });
  if (error) return { error: error.message };
  revalidatePath("/dashboard/fund");
  return { ok: true, message: "লেখা হয়েছে" };
}

export async function voidFundTxn(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const k = await keeper();
  if (!k) return NO;
  const id = z.uuid().safeParse(form.get("id"));
  const reason = z.string().trim().min(3).safeParse(form.get("reason"));
  if (!id.success || !reason.success) return { error: "কারণ লিখুন (কমপক্ষে ৩ অক্ষর)।" };
  const { error } = await k.supabase.from("dev_fund_txns").update({ voided_at: new Date().toISOString(), void_reason: reason.data }).eq("id", id.data).is("voided_at", null);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/fund");
  return { ok: true, message: "বাতিল হয়েছে" };
}
