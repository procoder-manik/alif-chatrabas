"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPeriod, getViewer } from "@/lib/data/viewer";

const Deposit = z.object({
  member_id: z.uuid("সদস্য বাছাই করুন"),
  deposited_on: z.iso.date("তারিখ দিন"),
  amount: z.coerce.number().min(0, "টাকা ০-এর কম হতে পারে না").default(0),
  rice_pots: z.coerce.number().min(0, "চাল ০-এর কম হতে পারে না").default(0),
  method: z.enum(["cash", "bkash", "nagad", "rocket", "bank", "other"]),
  txn_ref: z.string().trim().optional(),
  note: z.string().trim().optional(),
});

export async function addDeposit(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড: ডাটাবেস যুক্ত হলে সংরক্ষণ হবে।" };
  const parsed = Deposit.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.amount <= 0 && d.rice_pots <= 0) return { error: "টাকা বা চাল, অন্তত একটি দিন।" };

  const period = await getCurrentPeriod(d.deposited_on);
  if (!period) return { error: "এই তারিখের মাস এখনো খোলা হয়নি।" };

  const supabase = (await createClient())!;
  const { error } = await supabase.from("deposits").insert({
    period_id: period.id,
    member_id: d.member_id,
    deposited_on: d.deposited_on,
    amount: d.amount,
    rice_pots: d.rice_pots,
    method: d.method,
    txn_ref: d.txn_ref || null,
    note: d.note || null,
    received_by: viewer.memberId,
    created_by: viewer.memberId,
  });
  if (error) return { error: error.code === "42501" ? "এই মাসে জমা লেখার অনুমতি আপনার নেই।" : error.message };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "জমা সংরক্ষিত হয়েছে" };
}

export async function voidDeposit(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড।" };
  const id = z.uuid().safeParse(form.get("id"));
  const reason = z.string().trim().min(3, "কারণ লিখুন").safeParse(form.get("reason"));
  if (!id.success || !reason.success) return { error: "কারণ লিখুন (কমপক্ষে ৩ অক্ষর)।" };

  const supabase = (await createClient())!;
  const { error } = await supabase
    .from("deposits")
    .update({ voided_at: new Date().toISOString(), voided_by: viewer.memberId, void_reason: reason.data })
    .eq("id", id.data)
    .is("voided_at", null);
  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "বাতিল হয়েছে" };
}

/** Fix a wrong deposit in place (member, date, amount, rice, method, note). Every change is logged. */
export async function updateDeposit(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড।" };
  const id = z.uuid().safeParse(form.get("id"));
  const parsed = Deposit.safeParse(Object.fromEntries(form));
  if (!id.success) return { error: "জমা পাওয়া যায়নি।" };
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.amount <= 0 && d.rice_pots <= 0) return { error: "টাকা বা চাল, অন্তত একটি দিন।" };
  const supabase = (await createClient())!;
  const { data: old } = await supabase.from("deposits").select("period_id, voided_at").eq("id", id.data).single();
  if (!old) return { error: "জমা পাওয়া যায়নি।" };
  if (old.voided_at) return { error: "বাতিল করা জমা বদলানো যায় না।" };
  const period = await getCurrentPeriod(d.deposited_on);
  if (!period || period.id !== old.period_id) return { error: "তারিখ একই মাসের মধ্যে থাকতে হবে।" };
  const { error, count } = await supabase
    .from("deposits")
    .update(
      {
        member_id: d.member_id, deposited_on: d.deposited_on, amount: d.amount, rice_pots: d.rice_pots,
        method: d.method, txn_ref: d.txn_ref || null, note: d.note || null,
      },
      { count: "exact" },
    )
    .eq("id", id.data)
    .is("voided_at", null);
  if (error) return { error: error.code === "42501" ? "এই মাসে জমা বদলানোর অনুমতি আপনার নেই।" : error.message };
  if (!count) return { error: "এই মাস বন্ধ হয়ে গেছে বা বদলানোর অনুমতি নেই।" };
  revalidatePath("/dashboard", "layout");
  revalidatePath("/accounts");
  return { ok: true, message: "জমা বদলানো হয়েছে" };
}
