"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer, isTop } from "@/lib/data/viewer";

async function editor() {
  const viewer = await getViewer();
  if (viewer.demo || !(isTop(viewer) || viewer.roles.includes("meal_manager"))) return null;
  return { viewer, supabase: (await createClient())! };
}
const NO = { error: "শুধু অ্যাডমিন, মেস মনিটর বা এ মাসের মিল ম্যানেজার বদলাতে পারেন।" };

export async function saveMenu(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const e = await editor();
  if (!e) return NO;
  const rows: { weekday: number; slot: string; dishes: string; updated_by: string; updated_at: string }[] = [];
  const empty: { weekday: number; slot: string }[] = [];
  for (let d = 0; d < 7; d++) {
    for (const slot of ["lunch", "night"]) {
      const v = String(form.get(`m-${d}-${slot}`) ?? "").trim().slice(0, 200);
      if (v) rows.push({ weekday: d, slot, dishes: v, updated_by: e.viewer.memberId, updated_at: new Date().toISOString() });
      else empty.push({ weekday: d, slot });
    }
  }
  if (rows.length) {
    const { error } = await e.supabase.from("weekly_menu").upsert(rows);
    if (error) return { error: error.message };
  }
  for (const x of empty) await e.supabase.from("weekly_menu").delete().eq("weekday", x.weekday).eq("slot", x.slot);
  revalidatePath("/dashboard/grocery");
  revalidatePath("/");
  return { ok: true, message: "মেনু সংরক্ষণ হয়েছে" };
}

const Item = z.object({
  id: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().int().optional()),
  name_bn: z.string().trim().min(1, "নাম লিখুন").max(60),
  unit: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(20).optional()),
  est_price: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().min(0).optional()),
});

export async function saveGroceryItem(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const e = await editor();
  if (!e) return NO;
  const parsed = Item.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const row = { name_bn: d.name_bn, unit: d.unit ?? null, est_price: d.est_price ?? null };
  const { error } = d.id
    ? await e.supabase.from("grocery_items").update(row).eq("id", d.id)
    : await e.supabase.from("grocery_items").insert({ ...row, sort_order: 999 });
  if (error) return { error: error.message };
  revalidatePath("/dashboard/grocery");
  return { ok: true, message: d.id ? "সংরক্ষণ হয়েছে" : "যোগ হয়েছে" };
}

export async function toggleGroceryItem(id: number, active: boolean): Promise<ActionResult> {
  const e = await editor();
  if (!e) return NO;
  const { error } = await e.supabase.from("grocery_items").update({ is_active: active }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/grocery");
  return { ok: true };
}
