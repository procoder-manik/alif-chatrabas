"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer, isTop } from "@/lib/data/viewer";

async function planner() {
  const viewer = await getViewer();
  if (viewer.demo || !(isTop(viewer) || viewer.roles.includes("meal_manager"))) return null;
  return (await createClient())!;
}
const NO = { error: "শুধু অ্যাডমিন, মেস মনিটর বা এ মাসের মিল ম্যানেজার ফিস্ট সাজাতে পারেন।" };

const Feast = z.object({
  id: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.uuid().optional()),
  title: z.string().trim().min(2, "নাম লিখুন").max(100),
  feast_date: z.iso.date("তারিখ দিন"),
  menu: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(500).optional()),
  budget: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().min(0).optional()),
  cost_policy: z.enum(["meal_pool", "equal_share", "participants"]),
  album_id: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
});

export async function saveFeast(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await planner();
  if (!supabase) return NO;
  const parsed = Feast.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const { data: period } = await supabase.from("billing_periods").select("id").lte("starts_on", d.feast_date).gte("ends_on", d.feast_date).maybeSingle();
  const row = {
    title: d.title, feast_date: d.feast_date, menu: d.menu ?? null, budget: d.budget ?? null, cost_policy: d.cost_policy,
    album_id: d.album_id ?? null, period_id: period?.id ?? null,
  };
  const { error } = d.id ? await supabase.from("feasts").update(row).eq("id", d.id) : await supabase.from("feasts").insert(row);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/feasts");
  return { ok: true, message: d.id ? "সংরক্ষণ হয়েছে" : "ফিস্ট যোগ হয়েছে" };
}

/** Replaces the participant list: one checkbox per member (`p-<id>`), guests in `g-<id>`. */
export async function saveParticipants(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await planner();
  if (!supabase) return NO;
  const feastId = z.uuid().safeParse(form.get("feast_id"));
  if (!feastId.success) return { error: "ফিস্ট পাওয়া যায়নি।" };
  const rows: { feast_id: string; member_id: string; guest_count: number }[] = [];
  for (const [k, v] of form.entries()) {
    if (!k.startsWith("p-") || v !== "on") continue;
    const memberId = k.slice(2);
    const guests = Math.max(0, Math.min(20, Number(form.get(`g-${memberId}`) || 0)));
    rows.push({ feast_id: feastId.data, member_id: memberId, guest_count: guests });
  }
  const { error: delErr } = await supabase.from("feast_participants").delete().eq("feast_id", feastId.data);
  if (delErr) return { error: delErr.message };
  if (rows.length) {
    const { error } = await supabase.from("feast_participants").insert(rows);
    if (error) return { error: error.message };
  }
  revalidatePath("/dashboard/feasts");
  return { ok: true, message: `${rows.length} জন অংশ নিচ্ছেন` };
}

export async function deleteFeast(id: string): Promise<ActionResult> {
  const supabase = await planner();
  if (!supabase) return NO;
  const { error } = await supabase.from("feasts").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/feasts");
  return { ok: true };
}
