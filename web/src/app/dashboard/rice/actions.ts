"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPeriod, getViewer, isManager } from "@/lib/data/viewer";

const Day = z.object({
  date: z.iso.date(),
  rows: z.array(z.object({ memberId: z.uuid(), count: z.number().min(0).max(3).multipleOf(0.5) })).min(1),
});

/** One day of the rice register (how many times each member ate rice). */
export async function saveRiceDay(input: z.input<typeof Day>): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড: ডাটাবেস যুক্ত হলে সংরক্ষণ হবে।" };
  if (!isManager(viewer)) return { error: "শুধু ম্যানেজার চালের হিসাব লিখতে পারেন।" };
  const parsed = Day.safeParse(input);
  if (!parsed.success) return { error: "তথ্যে ভুল আছে (০ থেকে ৩)।" };
  const period = await getCurrentPeriod(parsed.data.date);
  if (!period) return { error: "এই তারিখের মাস এখনো খোলা হয়নি।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.from("rice_entries").upsert(
    parsed.data.rows.map((r) => ({
      member_id: r.memberId, entry_date: parsed.data.date, period_id: period.id, count: r.count,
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
