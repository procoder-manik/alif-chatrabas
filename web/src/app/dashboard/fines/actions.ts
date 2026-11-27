"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPeriod, getViewer, isManager } from "@/lib/data/viewer";

const denied = (code?: string, msg?: string) =>
  code === "42501" ? "এই মাসে জরিমানা দেওয়ার অনুমতি আপনার নেই।" : code === "23505" ? "এই জরিমানা আগেই দেওয়া হয়েছে।" : `সংরক্ষণ হয়নি: ${msg}`;

const Proposal = z.object({ periodId: z.uuid(), memberId: z.uuid(), rule: z.string(), refDate: z.iso.date() });

/** Impose rule-proposed fines (one or many) through impose_rule_fine(), which re-checks every proposal. */
export async function imposeRuleFines(items: z.input<typeof Proposal>[]): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার জরিমানা দিতে পারেন।" };
  const parsed = z.array(Proposal).min(1).safeParse(items);
  if (!parsed.success) return { error: "তথ্যে ভুল আছে।" };
  const supabase = (await createClient())!;
  let done = 0;
  for (const p of parsed.data) {
    const { error } = await supabase.rpc("impose_rule_fine", { p_period: p.periodId, p_member: p.memberId, p_rule: p.rule, p_ref_date: p.refDate });
    if (error) return { error: `${done} টি দেওয়া হয়েছে; তারপর থেমেছে: ${denied(error.code, error.message)}` };
    done++;
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: `${done} টি জরিমানা দেওয়া হয়েছে` };
}

const Manual = z.object({
  member_id: z.uuid("সদস্য বাছাই করুন"),
  rule_code: z.enum(["missed_meeting", "other"]),
  fine_date: z.iso.date("তারিখ দিন"),
  amount: z.coerce.number().positive("টাকার পরিমাণ দিন"),
  reason: z.string().trim().min(3, "কারণ লিখুন"),
});

export async function addManualFine(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার জরিমানা দিতে পারেন।" };
  const parsed = Manual.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const period = await getCurrentPeriod(d.fine_date);
  if (!period) return { error: "এই তারিখের মাস এখনো খোলা হয়নি।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.from("fines").insert({
    period_id: period.id, member_id: d.member_id, fine_date: d.fine_date, amount: d.amount, reason: d.reason,
    rule_code: d.rule_code, ref_date: d.rule_code === "missed_meeting" ? d.fine_date : null, imposed_by: viewer.memberId,
  });
  if (error) return { error: denied(error.code, error.message) };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "জরিমানা দেওয়া হয়েছে" };
}

export async function voidFine(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const id = z.uuid().safeParse(form.get("id"));
  const reason = z.string().trim().min(3).safeParse(form.get("reason"));
  if (!id.success || !reason.success) return { error: "কারণ লিখুন (কমপক্ষে ৩ অক্ষর)।" };
  const supabase = (await createClient())!;
  const { error } = await supabase
    .from("fines")
    .update({ voided_at: new Date().toISOString(), voided_by: viewer.memberId, void_reason: reason.data })
    .eq("id", id.data)
    .is("voided_at", null);
  if (error) return { error: denied(error.code, error.message) };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "বাতিল হয়েছে" };
}
