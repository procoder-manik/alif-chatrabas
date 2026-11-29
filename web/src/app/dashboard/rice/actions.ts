"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPeriod, getViewer, isManager } from "@/lib/data/viewer";

const Day = z.object({
  date: z.iso.date(),
  rows: z.array(z.object({ memberId: z.uuid(), count: z.number().min(0).max(6).multipleOf(0.5) })).min(1),
});

/** One day of the rice register (how many times each member ate rice). */
export async function saveRiceDay(input: z.input<typeof Day>): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড: ডাটাবেস যুক্ত হলে সংরক্ষণ হবে।" };
  if (!isManager(viewer)) return { error: "শুধু ম্যানেজার চালের হিসাব লিখতে পারেন।" };
  const parsed = Day.safeParse(input);
  if (!parsed.success) return { error: "তথ্যে ভুল আছে (০ থেকে ৬ পট)।" };
  const period = await getCurrentPeriod(parsed.data.date);
  if (!period) return { error: "এই তারিখের মাস এখনো খোলা হয়নি।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.from("rice_entries").upsert(
    parsed.data.rows.map((r) => ({
      member_id: r.memberId, entry_date: parsed.data.date, period_id: period.id, count: r.count, lunch_pots: null, night_pots: null,
      updated_by: viewer.memberId, updated_at: new Date().toISOString(),
    })),
    { onConflict: "member_id,entry_date" },
  );
  if (error) return { error: error.code === "42501" ? "এই মাসে চাল লেখার অনুমতি আপনার নেই।" : error.message };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "সংরক্ষিত হয়েছে" };
}

const Cooked = z.object({
  period_id: z.uuid(),
  rice_used_pots: z.preprocess((v) => (v === "" ? null : v), z.coerce.number().min(0).nullable()),
});

/** Optional: total rice cooked this month — spreads the real amount over everyone's rice count. */
export async function saveRiceCooked(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const parsed = Cooked.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "সঠিক সংখ্যা দিন।" };
  const supabase = (await createClient())!;
  const { error, count } = await supabase
    .from("billing_periods")
    .update({ rice_used_pots: parsed.data.rice_used_pots }, { count: "exact" })
    .eq("id", parsed.data.period_id);
  if (error) return { error: error.message };
  if (!count) return { error: "শুধু অ্যাডমিন বা এই মাসের মিল ম্যানেজার এটি বদলাতে পারেন।" };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "সংরক্ষিত হয়েছে" };
}

const pots = (max: number) => z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().min(0).max(max).nullable());
const Person = z.object({
  period_id: z.uuid(),
  member_id: z.uuid(),
  lunch: z.coerce.number().min(0).max(5),
  night: z.coerce.number().min(0).max(5),
  opening: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().min(-500).max(500).nullable()),
  deposit: pots(1000),
  used: pots(1000),
  note: z.string().trim().max(200).optional(),
});

const Pots = z.object({ member_id: z.uuid(), lunch: z.coerce.number().min(0).max(5), night: z.coerce.number().min(0).max(5), period_id: z.uuid().optional(), used: pots(1000) });

/** Pots per meal for one person (rice totals come from the deposits page and the meal sheet). */
export async function saveRicePots(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const parsed = Pots.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "সঠিক সংখ্যা দিন (পট)।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("set_rice_pots", { p_member: parsed.data.member_id, p_lunch: parsed.data.lunch, p_night: parsed.data.night });
  if (error) return { error: error.message.includes("not allowed") ? "শুধু অ্যাডমিন, মনিটর বা ম্যানেজার।" : error.message };
  const d = parsed.data;
  if (d.period_id) {
    // this month's rice used, typed by hand (empty = from meals); keep last month's rice and deposits as they are
    const { data: ov } = await supabase.from("rice_overrides").select("opening_pots, deposit_pots, note").eq("period_id", d.period_id).eq("member_id", d.member_id).maybeSingle();
    const keep = d.used != null || ov?.opening_pots != null || ov?.deposit_pots != null;
    const r = keep
      ? await supabase.from("rice_overrides").upsert({
          period_id: d.period_id, member_id: d.member_id, opening_pots: ov?.opening_pots ?? null, deposit_pots: ov?.deposit_pots ?? null,
          used_pots: d.used, note: ov?.note ?? null, updated_by: viewer.memberId, updated_at: new Date().toISOString(),
        })
      : await supabase.from("rice_overrides").delete().eq("period_id", d.period_id).eq("member_id", d.member_id);
    if (r.error) return { error: r.error.code === "42501" ? "এই মাস বন্ধ হয়ে গেছে বা বদলানোর অনুমতি নেই।" : r.error.message };
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "সংরক্ষিত হয়েছে" };
}

/** One person's rice: pots per meal (used from now on) and, if needed, this month's totals typed by hand. */
export async function saveRicePerson(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const parsed = Person.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "সঠিক সংখ্যা দিন (পট)।" };
  const d = parsed.data;
  const supabase = (await createClient())!;
  const pot = await supabase.rpc("set_rice_pots", { p_member: d.member_id, p_lunch: d.lunch, p_night: d.night });
  if (pot.error) return { error: pot.error.message.includes("not allowed") ? "শুধু অ্যাডমিন, মনিটর বা ম্যানেজার।" : pot.error.message };
  if (d.opening == null && d.deposit == null && d.used == null) {
    const del = await supabase.from("rice_overrides").delete().eq("period_id", d.period_id).eq("member_id", d.member_id);
    if (del.error) return { error: del.error.message };
  } else {
    const up = await supabase.from("rice_overrides").upsert({
      period_id: d.period_id, member_id: d.member_id, opening_pots: d.opening, deposit_pots: d.deposit, used_pots: d.used,
      note: d.note || null, updated_by: viewer.memberId, updated_at: new Date().toISOString(),
    });
    if (up.error) return { error: up.error.code === "42501" ? "এই মাস বন্ধ হয়ে গেছে বা বদলানোর অনুমতি নেই।" : up.error.message };
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "সংরক্ষিত হয়েছে" };
}
