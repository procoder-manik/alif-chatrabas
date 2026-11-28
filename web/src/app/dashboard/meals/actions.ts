"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPeriod, getViewer } from "@/lib/data/viewer";

const Guests = z.number().int().min(0, "গেস্ট সংখ্যা ০-এর কম হতে পারে না").max(20, "এক বেলায় সর্বোচ্চ ২০ জন গেস্ট");
const Input = z.object({
  date: z.iso.date(),
  rows: z
    .array(z.object({ memberId: z.uuid(), lunch: z.boolean(), night: z.boolean(), guestLunch: Guests, guestNight: Guests }))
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
  revalidatePath("/dashboard", "layout");
  revalidatePath("/");
  return { ok: true, message: "সংরক্ষিত হয়েছে" };
}
