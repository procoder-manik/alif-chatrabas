"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer, isTop } from "@/lib/data/viewer";

const ERR: Record<string, string> = {
  "only admin": "শুধু অ্যাডমিন বা মেস মনিটর রুম ভাড়ার হিসাব রাখতে পারেন।",
  "not late": "এই সদস্যের ভাড়া এখনো দেরি হয়নি বা পরিশোধিত।",
  "month not open": "এ মাসের খাতা খোলা হয়নি — আগে মাস খুলুন।",
};
const msg = (m: string) => ERR[m] ?? m;

async function top() {
  const viewer = await getViewer();
  if (viewer.demo || !isTop(viewer)) return null;
  return (await createClient())!;
}
const done = (message: string): ActionResult => {
  revalidatePath("/dashboard/rent");
  revalidatePath("/dashboard", "layout");
  revalidatePath("/");
  return { ok: true, message };
};

export async function setRent(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await top();
  if (!supabase) return { error: ERR["only admin"] };
  const parsed = z
    .object({
      member_id: z.uuid(),
      amount: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().min(0, "০ বা তার বেশি").max(100000).optional()),
      mode: z.enum(["advance", "month_end"]),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const { error } = await supabase.rpc("set_member_rent", { p_member: d.member_id, p_amount: d.amount ?? null, p_mode: d.mode } as never);
  if (error) return { error: msg(error.message) };
  return done("সংরক্ষণ হয়েছে");
}

export async function recordRent(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await top();
  if (!supabase) return { error: ERR["only admin"] };
  const parsed = z
    .object({
      member_id: z.uuid(),
      month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "কোন মাসের ভাড়া বেছে নিন"),
      amount: z.coerce.number().positive("টাকার পরিমাণ লিখুন"),
      paid_on: z.iso.date("তারিখ দিন"),
      note: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(200).optional()),
      status: z.enum(["paid", "due"]).default("paid"),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const [y, m] = d.month.split("-").map(Number);
  const { error } = await supabase.rpc("record_rent_payment", {
    p_member: d.member_id, p_year: y, p_month: m, p_amount: d.amount, p_paid_on: d.paid_on, p_note: d.note ?? null, p_status: d.status,
  } as never);
  if (error) return { error: msg(error.message) };
  return done(d.status === "paid" ? "ভাড়া জমা হয়েছে (নগদ)" : "বাকি হিসেবে লেখা হয়েছে");
}

export async function voidRent(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await top();
  if (!supabase) return { error: ERR["only admin"] };
  const id = z.uuid().safeParse(form.get("id"));
  const reason = z.string().trim().min(3).safeParse(form.get("reason"));
  if (!id.success || !reason.success) return { error: "কারণ লিখুন (কমপক্ষে ৩ অক্ষর)।" };
  const { error } = await supabase.rpc("void_rent_payment", { p_id: id.data, p_reason: reason.data });
  if (error) return { error: msg(error.message) };
  return done("বাতিল হয়েছে");
}

export async function fineLateRent(memberId: string): Promise<ActionResult> {
  const supabase = await top();
  if (!supabase) return { error: ERR["only admin"] };
  const { error } = await supabase.rpc("impose_rent_fine", { p_member: memberId });
  if (error) return { error: msg(error.message) };
  revalidatePath("/dashboard/fines");
  return done("জরিমানা বসানো হয়েছে");
}

export async function saveRentSettings(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await top();
  if (!supabase) return { error: ERR["only admin"] };
  const parsed = z
    .object({
      due_day: z.coerce.number().int().min(1).max(28),
      fine: z.coerce.number().min(0),
      from: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "কোন মাস থেকে হিসাব রাখবেন"),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const { error } = await supabase.rpc("update_rent_settings", {
    p_due_day: d.due_day, p_fine: d.fine, p_auto: form.get("auto") === "on", p_from: `${d.from}-01`,
  });
  if (error) return { error: msg(error.message) };
  return done("সেটিংস সংরক্ষণ হয়েছে");
}

/** A "বাকি" entry has now been paid in cash on the given date. */
export async function markRentPaid(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await top();
  if (!supabase) return { error: ERR["only admin"] };
  const parsed = z.object({ id: z.uuid(), paid_on: z.iso.date("তারিখ দিন") }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await supabase.rpc("mark_rent_paid", { p_id: parsed.data.id, p_paid_on: parsed.data.paid_on });
  if (error) return { error: msg(error.message) };
  return done("পরিশোধিত হিসেবে লেখা হয়েছে");
}
