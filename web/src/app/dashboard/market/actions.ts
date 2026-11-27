"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPeriod, getViewer, isManager } from "@/lib/data/viewer";

const denied = (code?: string, msg?: string) =>
  code === "42501" ? "এই কাজের অনুমতি আপনার নেই (মাস Close বা সময়সীমা পার হয়ে থাকতে পারে)।" : `সংরক্ষণ হয়নি: ${msg}`;

const num = z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().min(0).optional());

const NewDay = z.object({
  market_date: z.iso.date("তারিখ দিন"),
  lunch_meals: num,
  night_meals: num,
  advance_amount: num,
  note: z.string().trim().optional(),
});

/** Assign a market day to one or more shoppers. */
export async function createMarketDay(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড: ডাটাবেস যুক্ত হলে সংরক্ষণ হবে।" };
  const parsed = NewDay.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const shoppers = z.array(z.uuid()).min(1, "অন্তত একজন বাজারকারী বাছাই করুন").safeParse(form.getAll("shoppers"));
  if (!shoppers.success) return { error: "অন্তত একজন বাজারকারী বাছাই করুন" };

  const d = parsed.data;
  const period = await getCurrentPeriod(d.market_date);
  if (!period) return { error: "এই তারিখের মাস এখনো খোলা হয়নি।" };

  const supabase = (await createClient())!;
  const { data: day, error } = await supabase
    .from("market_days")
    .insert({
      period_id: period.id, market_date: d.market_date, lunch_meals: d.lunch_meals ?? null, night_meals: d.night_meals ?? null,
      advance_amount: d.advance_amount ?? null, note: d.note || null, paid_by: d.advance_amount ? viewer.memberId : null,
      created_by: viewer.memberId,
    })
    .select("id")
    .single();
  if (error || !day) return { error: denied(error?.code, error?.message) };

  const { error: e2 } = await supabase
    .from("market_shoppers")
    .insert(shoppers.data.map((member_id) => ({ market_day_id: day.id, member_id })));
  if (e2) {
    await supabase.from("market_days").delete().eq("id", day.id); // keep the pair consistent
    return { error: denied(e2.code, e2.message) };
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "বাজারের দায়িত্ব যোগ হয়েছে" };
}

const Line = z.object({
  groceryItemId: z.number().int().nullable(),
  name: z.string().trim(),
  qty: z.number().min(0).nullable(),
  unit: z.string().trim().nullable(),
  amount: z.number().min(0).nullable(),
});
const Sheet = z.object({ dayId: z.uuid(), lines: z.array(Line), complete: z.boolean() });

/**
 * Save the paper-style market sheet: item lines replace the old ones; the total becomes the actual cost.
 * Managers update the day directly; the assigned shopper completes it through complete_market_day().
 */
export async function saveMarketSheet(input: z.input<typeof Sheet>): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড।" };
  const parsed = Sheet.safeParse(input);
  if (!parsed.success) return { error: "তথ্যে ভুল আছে।" };
  const { dayId, complete } = parsed.data;
  const lines = parsed.data.lines.filter((l) => (l.amount ?? 0) > 0 || (l.qty ?? 0) > 0);
  if (lines.some((l) => !l.groceryItemId && !l.name)) return { error: "নতুন আইটেমের নাম লিখুন।" };
  const total = Math.round(lines.reduce((s, l) => s + (l.amount ?? 0), 0) * 100) / 100;
  if (complete && total <= 0) return { error: "সম্পন্ন করার আগে অন্তত একটি আইটেমের দাম লিখুন।" };

  const supabase = (await createClient())!;
  const del = await supabase.from("market_items").delete().eq("market_day_id", dayId);
  if (del.error) return { error: denied(del.error.code, del.error.message) };
  if (lines.length) {
    const ins = await supabase.from("market_items").insert(
      lines.map((l) => ({
        market_day_id: dayId,
        grocery_item_id: l.groceryItemId,
        custom_name: l.groceryItemId ? null : l.name,
        qty: l.qty,
        unit: l.unit || null,
        amount: l.amount,
      })),
    );
    if (ins.error) return { error: denied(ins.error.code, ins.error.message) };
  }

  if (isManager(viewer)) {
    const patch: { actual_amount: number; status?: "done"; completed_at?: string } = { actual_amount: total };
    if (complete) Object.assign(patch, { status: "done", completed_at: new Date().toISOString() });
    const up = await supabase.from("market_days").update(patch).eq("id", dayId).in("status", ["planned", "done"]);
    if (up.error) return { error: denied(up.error.code, up.error.message) };
  } else if (complete) {
    const rpc = await supabase.rpc("complete_market_day", { p_day: dayId, p_actual: total });
    if (rpc.error) return { error: rpc.error.message };
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: complete ? "বাজার সম্পন্ন হয়েছে" : "বাজার তালিকা সংরক্ষিত হয়েছে" };
}

/** Manager verification (the "ম্যানেজারের স্বাক্ষর" on the paper form). */
export async function approveMarketDay(dayId: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার অনুমোদন দিতে পারেন।" };
  const supabase = (await createClient())!;
  const { error, count } = await supabase
    .from("market_days")
    .update({ status: "approved", approved_by: viewer.memberId, approved_at: new Date().toISOString() }, { count: "exact" })
    .eq("id", dayId)
    .eq("status", "done");
  if (error) return { error: denied(error.code, error.message) };
  if (!count) return { error: "শুধু সম্পন্ন বাজার অনুমোদন করা যায়।" };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "অনুমোদিত" };
}

export async function cancelMarketDay(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার বাতিল করতে পারেন।" };
  const id = z.uuid().safeParse(form.get("id"));
  const reason = z.string().trim().min(3).safeParse(form.get("reason"));
  if (!id.success || !reason.success) return { error: "কারণ লিখুন (কমপক্ষে ৩ অক্ষর)।" };
  const supabase = (await createClient())!;
  const { error } = await supabase
    .from("market_days")
    .update({ status: "cancelled", note: `বাতিল: ${reason.data}` })
    .eq("id", id.data)
    .eq("status", "planned");
  if (error) return { error: denied(error.code, error.message) };
  await supabase.from("market_shoppers").update({ status: "cancelled" }).eq("market_day_id", id.data).eq("status", "assigned");
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "বাতিল হয়েছে" };
}
