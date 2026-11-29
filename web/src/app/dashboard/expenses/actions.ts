"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPeriod, getViewer, isManager } from "@/lib/data/viewer";

const denied = (code?: string, msg?: string) =>
  code === "42501" ? "এই মাসে খরচ লেখার অনুমতি আপনার নেই।" : `সংরক্ষণ হয়নি: ${msg}`;
const optDate = z.preprocess((v) => (v === "" ? undefined : v), z.iso.date().optional());

const Expense = z.object({
  category_id: z.coerce.number().int().positive("খাত বাছাই করুন"),
  description: z.string().trim().optional(),
  expense_date: z.iso.date("তারিখ দিন"),
  amount: z.coerce.number().positive("টাকার পরিমাণ দিন"),
  due_date: optDate,
  status: z.enum(["paid", "unpaid"]),
});

export async function addExpense(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড: ডাটাবেস যুক্ত হলে সংরক্ষণ হবে।" };
  if (!isManager(viewer)) return { error: "শুধু ম্যানেজার খরচ লিখতে পারেন।" };
  const parsed = Expense.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const period = await getCurrentPeriod(d.expense_date);
  if (!period) return { error: "এই তারিখের মাস এখনো খোলা হয়নি।" };

  const supabase = (await createClient())!;
  const { error } = await supabase.from("shared_expenses").insert({
    period_id: period.id,
    category_id: d.category_id,
    description: d.description || null,
    expense_date: d.expense_date,
    amount: d.amount,
    due_date: d.due_date ?? null,
    status: d.status,
    paid_on: d.status === "paid" ? d.expense_date : null,
    paid_by: d.status === "paid" ? viewer.memberId : null,
    created_by: viewer.memberId,
  });
  if (error) return { error: denied(error.code, error.message) };
  revalidatePath("/dashboard", "layout");
  revalidatePath("/");
  return { ok: true, message: "খরচ সংরক্ষিত হয়েছে" };
}

export async function markExpensePaid(id: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const supabase = (await createClient())!;
  const { error } = await supabase
    .from("shared_expenses")
    .update({ status: "paid", paid_on: new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 10), paid_by: viewer.memberId })
    .eq("id", id)
    .eq("status", "unpaid");
  if (error) return { error: denied(error.code, error.message) };
  revalidatePath("/dashboard", "layout");
  revalidatePath("/");
  return { ok: true };
}

export async function voidExpense(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const id = z.uuid().safeParse(form.get("id"));
  const reason = z.string().trim().min(3).safeParse(form.get("reason"));
  if (!id.success || !reason.success) return { error: "কারণ লিখুন (কমপক্ষে ৩ অক্ষর)।" };
  const supabase = (await createClient())!;
  const { error } = await supabase
    .from("shared_expenses")
    .update({ voided_at: new Date().toISOString(), voided_by: viewer.memberId, void_reason: reason.data })
    .eq("id", id.data)
    .is("voided_at", null);
  if (error) return { error: denied(error.code, error.message) };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "বাতিল হয়েছে" };
}

export async function setBillImage(id: string, path: string | null): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমোতে সংরক্ষণ হয় না।" };
  const supabase = (await createClient())!;
  const { data: old } = await supabase.from("shared_expenses").select("bill_image_path").eq("id", id).single();
  const { error } = await supabase.rpc("set_bill_image", { p_expense: id, p_path: path } as never);
  if (error) return { error: error.message === "not allowed" ? "শুধু ম্যানেজাররা বিলের কপি দিতে পারেন।" : error.message };
  if (old?.bill_image_path && old.bill_image_path !== path) await supabase.storage.from("bills").remove([old.bill_image_path]);
  revalidatePath("/dashboard/bills");
  revalidatePath("/bills");
  revalidatePath("/");
  return { ok: true };
}

/** Fix a wrong entry in place (date, head, description, amount, due date, paid or not). Every change is logged. */
export async function updateExpense(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড।" };
  if (!isManager(viewer)) return { error: "শুধু ম্যানেজার খরচ বদলাতে পারেন।" };
  const id = z.uuid().safeParse(form.get("id"));
  const parsed = Expense.safeParse(Object.fromEntries(form));
  if (!id.success) return { error: "খরচ পাওয়া যায়নি।" };
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const supabase = (await createClient())!;
  const { data: old } = await supabase.from("shared_expenses").select("period_id, status, paid_on, voided_at").eq("id", id.data).single();
  if (!old) return { error: "খরচ পাওয়া যায়নি।" };
  if (old.voided_at) return { error: "বাতিল করা খরচ বদলানো যায় না।" };
  const period = await getCurrentPeriod(d.expense_date);
  if (!period || period.id !== old.period_id) return { error: "তারিখ একই মাসের মধ্যে থাকতে হবে — অন্য মাসে নিতে চাইলে বাতিল করে নতুন লিখুন।" };
  const { error, count } = await supabase
    .from("shared_expenses")
    .update(
      {
        category_id: d.category_id,
        description: d.description || null,
        expense_date: d.expense_date,
        amount: d.amount,
        due_date: d.due_date ?? null,
        status: d.status,
        paid_on: d.status === "paid" ? (old.paid_on ?? d.expense_date) : null,
      },
      { count: "exact" },
    )
    .eq("id", id.data)
    .is("voided_at", null);
  if (error) return { error: denied(error.code, error.message) };
  if (!count) return { error: "এই মাস বন্ধ হয়ে গেছে বা বদলানোর অনুমতি নেই।" };
  revalidatePath("/dashboard", "layout");
  revalidatePath("/accounts");
  return { ok: true, message: "খরচ বদলানো হয়েছে" };
}
