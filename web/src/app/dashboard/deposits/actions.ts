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

const MoneyRow = z.object({ id: z.uuid().nullable(), date: z.iso.date("প্রতিটি সারিতে তারিখ দিন"), amount: z.number().positive("টাকার পরিমাণ দিন") });
const RiceRow = z.object({ id: z.uuid().nullable(), date: z.iso.date("প্রতিটি সারিতে তারিখ দিন"), pots: z.number().positive("পটের সংখ্যা দিন") });
const MemberDeposits = z.object({
  periodId: z.uuid(),
  memberId: z.uuid(),
  money: z.array(MoneyRow).max(40),
  rice: z.array(RiceRow).max(40),
  /** previous month's rice: + = had extra, − = owed; null = leave it to the system */
  riceOpening: z.number().min(-500).max(500).nullable(),
});

/**
 * One member's whole month of deposits at once: every money and rice entry (add, change, remove)
 * and last month's rice. Removed entries are voided, not deleted, so the history stays.
 */
export async function saveMemberDeposits(input: z.input<typeof MemberDeposits>): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড।" };
  const parsed = MemberDeposits.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const supabase = (await createClient())!;
  const { data: period } = await supabase.from("billing_periods").select("starts_on, ends_on, status").eq("id", d.periodId).single();
  if (!period) return { error: "মাস পাওয়া যায়নি।" };
  const outside = [...d.money, ...d.rice].find((r) => r.date < (period.starts_on ?? "") || r.date > (period.ends_on ?? "9999"));
  if (outside) return { error: "সব তারিখ এই মাসের মধ্যে হতে হবে।" };

  const { data: existing, error: readErr } = await supabase
    .from("deposits")
    .select("id, deposited_on, amount, rice_pots")
    .eq("period_id", d.periodId)
    .eq("member_id", d.memberId)
    .is("voided_at", null);
  if (readErr) return { error: readErr.message };

  const money = new Map(d.money.filter((r) => r.id).map((r) => [r.id!, r]));
  const rice = new Map(d.rice.filter((r) => r.id).map((r) => [r.id!, r]));
  const now = new Date().toISOString();
  const denied = (code?: string, msg?: string) => (code === "42501" ? "এই মাসে জমা বদলানোর অনুমতি আপনার নেই।" : msg ?? "সংরক্ষণ হয়নি।");

  // existing entries: keep, change or remove
  for (const e of existing ?? []) {
    const m = money.get(e.id);
    const r = rice.get(e.id);
    const amount = m?.amount ?? 0;
    const pots = r?.pots ?? 0;
    if (amount <= 0 && pots <= 0) {
      const v = await supabase.from("deposits").update({ voided_at: now, voided_by: viewer.memberId, void_reason: "জমার হিসাব থেকে সরানো" }).eq("id", e.id);
      if (v.error) return { error: denied(v.error.code, v.error.message) };
      continue;
    }
    const date = m?.date ?? r?.date ?? e.deposited_on;
    if (date !== e.deposited_on || amount !== Number(e.amount) || pots !== Number(e.rice_pots)) {
      const u = await supabase.from("deposits").update({ deposited_on: date, amount, rice_pots: pots }).eq("id", e.id);
      if (u.error) return { error: denied(u.error.code, u.error.message) };
    }
  }

  // new entries
  const fresh = [
    ...d.money.filter((r) => !r.id).map((r) => ({ deposited_on: r.date, amount: r.amount, rice_pots: 0 })),
    ...d.rice.filter((r) => !r.id).map((r) => ({ deposited_on: r.date, amount: 0, rice_pots: r.pots })),
  ];
  if (fresh.length) {
    const ins = await supabase.from("deposits").insert(
      fresh.map((f) => ({ ...f, period_id: d.periodId, member_id: d.memberId, method: "cash" as const, received_by: viewer.memberId, created_by: viewer.memberId })),
    );
    if (ins.error) return { error: denied(ins.error.code, ins.error.message) };
  }

  // last month's rice (and stop any hand-typed deposit total, the entries above are the deposits now)
  const { data: ov } = await supabase.from("rice_overrides").select("used_pots, note").eq("period_id", d.periodId).eq("member_id", d.memberId).maybeSingle();
  if (d.riceOpening != null || ov) {
    const keep = d.riceOpening != null || ov?.used_pots != null;
    const op = keep
      ? await supabase.from("rice_overrides").upsert({
          period_id: d.periodId, member_id: d.memberId, opening_pots: d.riceOpening, deposit_pots: null,
          used_pots: ov?.used_pots ?? null, note: ov?.note ?? null, updated_by: viewer.memberId, updated_at: now,
        })
      : await supabase.from("rice_overrides").delete().eq("period_id", d.periodId).eq("member_id", d.memberId);
    if (op.error) return { error: denied(op.error.code, op.error.message) };
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath("/accounts");
  return { ok: true, message: "জমার হিসাব সংরক্ষিত হয়েছে" };
}
