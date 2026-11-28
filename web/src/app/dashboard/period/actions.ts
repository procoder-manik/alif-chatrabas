"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/data/viewer";

const msg = (m: string) =>
  m.includes("not allowed") ? "এই মাস বন্ধ করার অনুমতি আপনার নেই (শুধু ওই মাসের মিল ম্যানেজার, মেস মনিটর বা অ্যাডমিন)।"
  : m.includes("already closed") ? "মাসটি আগেই বন্ধ হয়েছে।"
  : m.includes("reason") ? "সংশোধিত মাস বন্ধ করতে কারণ লিখুন।"
  : m.includes("only admin") ? "শুধু অ্যাডমিন মাস আবার খুলতে পারেন।"
  : m;

/** Freeze the month: snapshot, every member's statement and invoice (new version each time). */
export async function closeMonth(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড।" };
  const id = z.uuid().safeParse(form.get("period_id"));
  if (!id.success) return { error: "মাস পাওয়া যায়নি।" };
  const reason = String(form.get("reason") ?? "").trim() || undefined;
  const supabase = (await createClient())!;
  const { data, error } = await supabase.rpc("close_period", { p_period: id.data, p_reason: reason });
  if (error) return { error: msg(error.message) };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: `মাস বন্ধ হয়েছে — ইনভয়েস সংস্করণ ${data}` };
}

export async function reopenMonth(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড।" };
  const id = z.uuid().safeParse(form.get("period_id"));
  const reason = z.string().trim().min(5).safeParse(form.get("reason"));
  if (!id.success || !reason.success) return { error: "কেন আবার খুলছেন লিখুন (কমপক্ষে ৫ অক্ষর)।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("reopen_period", { p_period: id.data, p_reason: reason.data });
  if (error) return { error: msg(error.message) };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "মাস আবার খোলা হয়েছে। সংশোধনের পর আবার বন্ধ করুন।" };
}

/** The month's fixed (minimum) meals: 14 by default, fewer when the khala missed days. */
export async function setFixedMeals(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমোতে সংরক্ষণ হয় না।" };
  const parsed = z
    .object({ period_id: z.uuid(), meals: z.coerce.number().min(0, "০ থেকে ৩১").max(31, "০ থেকে ৩১").multipleOf(0.5, "½ করে দেওয়া যায়") })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("set_fixed_meals", { p_period: parsed.data.period_id, p_meals: parsed.data.meals });
  if (error) return { error: error.message === "not allowed" ? "শুধু এই মাসের মিল ম্যানেজার, মনিটর বা অ্যাডমিন বদলাতে পারেন।" : error.message === "month closed" ? "মাস বন্ধ হয়ে গেছে।" : error.message };
  revalidatePath("/dashboard", "layout");
  revalidatePath("/");
  return { ok: true, message: `এ মাসের নির্ধারিত মিল এখন ${parsed.data.meals}টি` };
}
