"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPeriod, getViewer, isManager } from "@/lib/data/viewer";

const denied = (code?: string, msg?: string) =>
  code === "42501" ? "এই কাজের অনুমতি আপনার নেই (মাস বন্ধ বা সময়সীমা পার হয়ে থাকতে পারে)।" : `সংরক্ষণ হয়নি: ${msg}`;

const num = z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().min(0).optional());

const NewDay = z.object({
  market_date: z.iso.date("তারিখ দিন"),
  lunch_meals: num,
  night_meals: num,
  advance_amount: num,
  note: z.string().trim().optional(),
});

/** Assign a market day to one or more shoppers. */
/** Put the menu's shopping list on every untouched planned market day of the month. */
async function refillFromMenu(periodId: string) {
  const supabase = await createClient();
  await supabase?.rpc("fill_period_markets", { p_period: periodId });
}

/** "Apply the menu" button: refill all market days of a month that nothing was bought on yet. */
export async function applyMenuToMonth(periodId: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const supabase = (await createClient())!;
  const { data, error } = await supabase.rpc("fill_period_markets", { p_period: periodId });
  if (error) return { error: denied(error.code, error.message) };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: `${data ?? 0}টি বাজারে মেনুর তালিকা বসেছে` };
}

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
  await refillFromMenu(period.id);
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "বাজারের দায়িত্ব যোগ হয়েছে" };
}

const Line = z.object({
  groceryItemId: z.number().int().nullable(),
  name: z.string().trim(),
  qty: z.number().min(0).nullable(),
  unit: z.string().trim().nullable(),
  amount: z.number().min(0).nullable(),
  plannedQty: z.number().min(0).nullable().optional(),
  plannedAmount: z.number().min(0).nullable().optional(),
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
  // keep bought lines and the menu's planned lines (so the list stays for the next save)
  const lines = parsed.data.lines.filter((l) => (l.amount ?? 0) > 0 || (l.qty ?? 0) > 0 || l.plannedQty != null || l.plannedAmount != null);
  if (lines.some((l) => !l.groceryItemId && !l.name && ((l.amount ?? 0) > 0 || (l.qty ?? 0) > 0))) return { error: "নতুন আইটেমের নাম লিখুন।" };
  const total = Math.round(lines.reduce((s, l) => s + (l.amount ?? 0), 0) * 100) / 100;
  if (complete && total <= 0) return { error: "সম্পন্ন করার আগে অন্তত একটি আইটেমের দাম লিখুন — অথবা ম্যানেজার বাজারের তালিকা থেকে ✏️ চেপে মোট টাকা বসাতে পারেন।" };

  const supabase = (await createClient())!;
  const del = await supabase.from("market_items").delete().eq("market_day_id", dayId);
  if (del.error) return { error: denied(del.error.code, del.error.message) };
  if (lines.length) {
    const ins = await supabase.from("market_items").insert(
      lines.map((l) => ({
        market_day_id: dayId,
        grocery_item_id: l.groceryItemId,
        custom_name: l.groceryItemId ? null : l.name,
        qty: l.qty || null,
        unit: l.unit || null,
        amount: l.amount || null,
        planned_qty: l.plannedQty ?? null,
        planned_amount: l.plannedAmount ?? null,
      })).filter((l) => l.grocery_item_id || l.custom_name),
    );
    if (ins.error) return { error: denied(ins.error.code, ins.error.message) };
  }

  const bought = lines.some((l) => (l.amount ?? 0) > 0);
  if (isManager(viewer)) {
    const patch: { actual_amount?: number; status?: "approved"; completed_at?: string; approved_by?: string; approved_at?: string } = bought ? { actual_amount: total } : {};
    // a manager finishing the day approves it at the same time
    if (complete) Object.assign(patch, { status: "approved", completed_at: new Date().toISOString(), approved_by: viewer.memberId, approved_at: new Date().toISOString() });
    if (Object.keys(patch).length) {
      const up = await supabase.from("market_days").update(patch).eq("id", dayId).in("status", ["planned", "done"]);
      if (up.error) return { error: denied(up.error.code, up.error.message) };
    }
  } else if (complete) {
    const rpc = await supabase.rpc("complete_market_day", { p_day: dayId, p_actual: total });
    if (rpc.error) return { error: rpc.error.message };
  }
  revalidatePath("/dashboard", "layout");
  return {
    ok: true,
    message: complete ? (isManager(viewer) ? "বাজার সম্পন্ন ও অনুমোদিত হয়েছে" : "বাজার সম্পন্ন হয়েছে — ম্যানেজার অনুমোদন দিলে হিসাবে যোগ হবে") : "বাজার তালিকা সংরক্ষিত হয়েছে",
  };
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

const Schedule = z.object({
  period_id: z.uuid(),
  from: z.iso.date("শুরুর তারিখ দিন"),
  every: z.coerce.number().int().min(1).max(7),
  per_day: z.coerce.number().int().min(1).max(3),
});

/** Fill the month with market days in a fair rotation (existing days are kept). */
export async function generateSchedule(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার তালিকা তৈরি করতে পারেন।" };
  const parsed = Schedule.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const supabase = (await createClient())!;
  const { data, error } = await supabase.rpc("generate_market_schedule", {
    p_period: d.period_id, p_from: d.from, p_every: d.every, p_per_day: d.per_day,
  });
  if (error) return { error: denied(error.code, error.message) };
  await refillFromMenu(d.period_id);
  revalidatePath("/dashboard", "layout");
  revalidatePath("/");
  return { ok: true, message: data ? `${data} দিনের বাজার তালিকা তৈরি হয়েছে — মেনু থেকে প্রতিটির জিনিসের তালিকাও বসে গেছে` : "নতুন কোনো দিন যোগ হয়নি (সব দিনে আগেই বাজার আছে)" };
}

const Edit = z.object({
  id: z.uuid(),
  market_date: z.iso.date("তারিখ দিন"),
  lunch_meals: num,
  night_meals: num,
  advance_amount: num,
  actual_amount: num,
  note: z.string().trim().optional(),
});

/** Change date, meals, advance money and shoppers of a day that is not finished yet. */
export async function updateMarketDay(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার বদলাতে পারেন।" };
  const parsed = Edit.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const shoppers = z.array(z.uuid()).min(1).safeParse(form.getAll("shoppers"));
  if (!shoppers.success) return { error: "অন্তত একজন বাজারকারী বাছাই করুন" };
  const d = parsed.data;

  const supabase = (await createClient())!;
  const { data: day } = await supabase.from("market_days").select("period_id, status, actual_amount").eq("id", d.id).single();
  if (!day) return { error: "বাজার পাওয়া যায়নি।" };
  const period = await getCurrentPeriod(d.market_date);
  if (!period || period.id !== day.period_id) return { error: "তারিখ একই মাসের মধ্যে থাকতে হবে।" };

  // The total can be typed directly (no item list needed); a planned day with a total counts as done.
  const total = d.actual_amount ?? null;
  const totalPatch =
    total != null && total > 0
      ? {
          actual_amount: total,
          ...(day.status === "planned" || day.status === "missed" || day.status === "done"
            ? { status: "approved" as const, completed_at: new Date().toISOString(), approved_by: viewer.memberId, approved_at: new Date().toISOString() }
            : {}),
        }
      : total === 0 || (total == null && form.get("actual_amount") === "" && day.actual_amount != null)
        ? { actual_amount: null }
        : {};
  const up = await supabase
    .from("market_days")
    .update({
      market_date: d.market_date, lunch_meals: d.lunch_meals ?? null, night_meals: d.night_meals ?? null,
      advance_amount: d.advance_amount ?? null, note: d.note || null, paid_by: d.advance_amount ? viewer.memberId : null,
      ...totalPatch,
    })
    .eq("id", d.id);
  if (up.error) return { error: denied(up.error.code, up.error.message) };

  // Shoppers: keep the ones still chosen, mark removed ones as reassigned (history stays), add new ones.
  const { data: current } = await supabase
    .from("market_shoppers").select("id, member_id").eq("market_day_id", d.id).in("status", ["assigned", "done", "missed"]);
  const keep = new Set(shoppers.data);
  const removed = (current ?? []).filter((c) => !keep.has(c.member_id)).map((c) => c.id);
  const existing = new Set((current ?? []).map((c) => c.member_id));
  const added = shoppers.data.filter((id) => !existing.has(id));
  if (removed.length) {
    const r = await supabase.from("market_shoppers").update({ status: "reassigned" }).in("id", removed);
    if (r.error) return { error: denied(r.error.code, r.error.message) };
  }
  if (added.length) {
    const a = await supabase.from("market_shoppers").insert(added.map((member_id) => ({ market_day_id: d.id, member_id })));
    if (a.error) return { error: denied(a.error.code, a.error.message) };
  }
  await refillFromMenu(day.period_id);
  revalidatePath("/dashboard", "layout");
  revalidatePath("/");
  return { ok: true, message: "বদল সংরক্ষিত হয়েছে" };
}

async function managerRpc(fn: "trash_market_day" | "restore_market_day", id: string, ok: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc(fn, { p_day: id });
  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout");
  revalidatePath("/");
  return { ok: true, message: ok };
}

export const trashMarketDay = async (id: string) => managerRpc("trash_market_day", id, "ট্র্যাশে সরানো হয়েছে");
export const restoreMarketDay = async (id: string) => managerRpc("restore_market_day", id, "ফেরত আনা হয়েছে");

/** Delete a trashed day for good (only days that never counted towards the accounts). */
export async function purgeMarketDay(id: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const supabase = (await createClient())!;
  const { error, count } = await supabase.from("market_days").delete({ count: "exact" }).eq("id", id).not("deleted_at", "is", null);
  if (error) return { error: denied(error.code, error.message) };
  if (!count) return { error: "মুছে ফেলা যায়নি।" };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "স্থায়ীভাবে মুছে ফেলা হয়েছে" };
}

/** The shopper finishes the day with just the total (no item list). Waits for a manager's approval. */
export async function completeMyMarket(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড।" };
  const parsed = z.object({ id: z.uuid(), amount: z.coerce.number().positive("মোট টাকা লিখুন") }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("complete_market_day", { p_day: parsed.data.id, p_actual: parsed.data.amount });
  if (error) return { error: error.message.includes("not open") ? "এই বাজার আগেই সম্পন্ন হয়েছে বা মাস বন্ধ।" : "শুধু এই দিনের বাজারকারী বা ম্যানেজার পারবেন।" };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: isManager(viewer) ? "সম্পন্ন ও অনুমোদিত" : "সম্পন্ন হয়েছে — ম্যানেজার অনুমোদন দিলে হিসাবে যোগ হবে" };
}

/** Send a reported market back to the shopper. */
export async function rejectMarketDay(dayId: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("reject_market_day", { p_day: dayId });
  if (error) return { error: "ফেরত পাঠানো যায়নি।" };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "বাজারকারীর কাছে ফেরত পাঠানো হয়েছে" };
}

/** Manager takes back an approval so the day can be fixed; approve again afterwards. */
export async function unapproveMarketDay(dayId: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("unapprove_market_day", { p_day: dayId });
  if (error) return { error: error.message.includes("not approved") ? "এটি অনুমোদিত অবস্থায় নেই।" : "এই মাস বন্ধ বা অনুমতি নেই।" };
  revalidatePath("/dashboard", "layout");
  revalidatePath("/accounts");
  return { ok: true, message: "অনুমোদন তোলা হয়েছে — ঠিক করে আবার অনুমোদন দিন" };
}
