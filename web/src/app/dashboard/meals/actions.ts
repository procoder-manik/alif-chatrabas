"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPeriod, getViewer } from "@/lib/data/viewer";
import { todayBD } from "@/lib/format";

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

const Totals = z.object({
  period_id: z.uuid(), member_id: z.uuid(),
  own: z.coerce.number().min(0, "০-এর কম হবে না").max(31, "মাসের দিনের চেয়ে বেশি হবে না"),
  guest: z.coerce.number().min(0, "০-এর কম হবে না").max(500),
});

/** Hand fix of a member's month totals (own and guest meals). */
export async function saveMealTotals(_prev: { ok?: boolean; error?: string; message?: string }, form: FormData) {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড।" };
  const parsed = Totals.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if ((d.own * 2) % 1 !== 0 || (d.guest * 2) % 1 !== 0) return { error: "½ এর গুণিতক দিন।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("set_meal_totals", { p_period: d.period_id, p_member: d.member_id, p_own_total: d.own, p_guest_total: d.guest });
  if (error) {
    return {
      error: error.code === "42501" ? "এই মাসের মিল বদলানোর অনুমতি আপনার নেই।"
        : error.message.includes("own out of range") ? "নিজের মিল মাসের দিনের চেয়ে বেশি হতে পারে না।"
        : error.message,
    };
  }
  revalidatePath("/dashboard", "layout");
  revalidatePath("/");
  return { ok: true, message: "মোট মিল সংরক্ষিত হয়েছে" };
}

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
  const held: string[] = [];
  if (parsed.data.date >= todayBD()) {
    const [{ data: holds }, { data: before }, { data: names }] = await Promise.all([
      supabase.rpc("member_holds", { p_period: period.id }),
      supabase.from("meal_entries").select("member_id, lunch, night").eq("meal_date", parsed.data.date),
      supabase.from("members").select("id, full_name"),
    ]);
    const was = new Map((before ?? []).map((b) => [b.member_id, b]));
    const nameBy = new Map((names ?? []).map((n) => [n.id, n.full_name]));
    for (const h of holds ?? []) {
      const r = parsed.data.rows.find((x) => x.memberId === h.member_id);
      if (!r) continue;
      const w = was.get(h.member_id);
      const newLunch = r.lunch && !(Number(w?.lunch ?? 0) > 0);
      const newNight = r.night && !(Number(w?.night ?? 0) > 0);
      if (h.meal_held && (newLunch || newNight)) {
        if (newLunch) { r.lunch = false; r.riceLunch = 0; }
        if (newNight) { r.night = false; r.riceNight = 0; }
        held.push(`${nameBy.get(h.member_id) ?? ""} (মিল বন্ধ)`);
      } else if (h.rice_held && ((newLunch && r.riceLunch > 0) || (newNight && r.riceNight > 0))) {
        if (newLunch) r.riceLunch = 0;
        if (newNight) r.riceNight = 0;
        held.push(`${nameBy.get(h.member_id) ?? ""} (চাল বন্ধ)`);
      }
    }
  }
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
  return {
    ok: true,
    message: held.length ? `সংরক্ষিত — তবে বাকির কারণে আটকানো: ${held.join(", ")}। চালাতে নামের পাশে ‘চালু করুন’ চাপুন।` : "মিল ও চাল সংরক্ষিত হয়েছে",
  };
}

/** Manager lets a held member eat (or get rice) for the rest of this month anyway. */
export async function allowHeld(periodId: string, memberId: string, kind: "meal" | "rice", allow: boolean): Promise<SaveResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { ok: false, message: "ডেমো মোড।" };
  const supabase = (await createClient())!;
  const { data: cur } = await supabase.from("meal_hold_overrides").select("allow_meal, allow_rice").eq("period_id", periodId).eq("member_id", memberId).maybeSingle();
  const { error } = await supabase.rpc("set_meal_hold_override", {
    p_period: periodId, p_member: memberId,
    p_allow_meal: kind === "meal" ? allow : cur?.allow_meal ?? false,
    p_allow_rice: kind === "rice" ? allow : cur?.allow_rice ?? false,
  });
  if (error) return { ok: false, message: error.code === "42501" ? "এই অনুমতি আপনার নেই।" : error.message };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: kind === "meal" ? "এ মাসে মিল চালু রাখা হলো" : "এ মাসে চাল চালু রাখা হলো" };
}
