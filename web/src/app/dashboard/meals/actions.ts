"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPeriod, getViewer } from "@/lib/data/viewer";

const Guests = z.number().int().min(0, "গেস্ট সংখ্যা ০-এর কম হতে পারে না").max(20, "এক বেলায় সর্বোচ্চ ২০ জন গেস্ট");
const Pots = z.number().min(0, "চাল ০-এর কম হতে পারে না").max(5, "এক বেলায় সর্বোচ্চ ৫ পট").multipleOf(0.5);
const Input = z.object({
  date: z.iso.date(),
  rows: z
    .array(
      z.object({
        memberId: z.uuid(), lunch: z.boolean(), night: z.boolean(), guestLunch: Guests, guestNight: Guests,
        potLunch: z.number().min(0).max(5), potNight: z.number().min(0).max(5),
        riceLunch: Pots, riceNight: Pots,
      }),
    )
    .min(1),
});

export type SaveResult = { ok: boolean; message: string };

/**
 * Saves one day: each member's lunch/night (½ meal each) and guests per slot, in one transaction
 * (save_meal_day). RLS decides whether this user may write this month.
 */
export async function saveMeals(input: z.input<typeof Input>): Promise<SaveResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { ok: false, message: "ডেমো মোড: ডাটাবেস যুক্ত হলে সংরক্ষণ হবে।" };

  const parsed = Input.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "তথ্যে ভুল আছে।" };

  const period = await getCurrentPeriod(parsed.data.date);
  if (!period) return { ok: false, message: "এই তারিখের মাস এখনো খোলা হয়নি।" };
  if (period.status !== "open" && !viewer.roles.includes("admin")) {
    return { ok: false, message: "এই মাস বন্ধ হয়ে গেছে; শুধু অ্যাডমিন বদলাতে পারবেন।" };
  }

  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("save_meal_day", {
    p_date: parsed.data.date,
    p_rows: parsed.data.rows.map((r) => ({
      member_id: r.memberId,
      lunch: r.lunch,
      night: r.night,
      guest_lunch: r.guestLunch,
      guest_night: r.guestNight,
    })),
  });
  if (error) {
    return {
      ok: false,
      message: error.code === "42501" ? "এই মাসের মিল বদলানোর অনুমতি আপনার নেই।" : `সংরক্ষণ হয়নি: ${error.message}`,
    };
  }

  // Rice: only store a day that differs from meals × the person's usual pots; otherwise it is counted on its own.
  const rows = parsed.data.rows;
  const auto = (r: (typeof rows)[number]) => ({ l: r.lunch ? r.potLunch : 0, n: r.night ? r.potNight : 0 });
  const typed = rows.filter((r) => { const a = auto(r); return r.riceLunch !== a.l || r.riceNight !== a.n; });
  const plain = rows.filter((r) => !typed.includes(r)).map((r) => r.memberId);
  if (typed.length) {
    const up = await supabase.from("rice_entries").upsert(
      typed.map((r) => ({
        member_id: r.memberId, entry_date: parsed.data.date, period_id: period.id,
        count: r.riceLunch + r.riceNight, lunch_pots: r.riceLunch, night_pots: r.riceNight,
        updated_by: viewer.memberId, updated_at: new Date().toISOString(),
      })),
      { onConflict: "member_id,entry_date" },
    );
    if (up.error) return { ok: false, message: `মিল সংরক্ষিত, কিন্তু চাল হয়নি: ${up.error.message}` };
  }
  if (plain.length) {
    const del = await supabase.from("rice_entries").delete().eq("entry_date", parsed.data.date).in("member_id", plain);
    if (del.error) return { ok: false, message: `মিল সংরক্ষিত, কিন্তু চাল হয়নি: ${del.error.message}` };
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath("/");
  return { ok: true, message: "মিল ও চাল সংরক্ষিত হয়েছে" };
}
