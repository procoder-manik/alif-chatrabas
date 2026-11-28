"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer, isTop } from "@/lib/data/viewer";
import { todayBD } from "@/lib/format";

async function top() {
  const viewer = await getViewer();
  if (viewer.demo || !isTop(viewer)) return null;
  return (await createClient())!;
}
const NO = { error: "শুধু অ্যাডমিন বা মেস মনিটর রুম সাজাতে পারেন।" };
const done = (message: string): ActionResult => {
  revalidatePath("/dashboard/rooms");
  revalidatePath("/", "layout");
  return { ok: true, message };
};

const Room = z.object({
  id: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.uuid().optional()),
  room_no: z.string().trim().min(1, "রুম নম্বর লিখুন").max(20),
  capacity: z.coerce.number().int().min(1, "কমপক্ষে ১ জন").max(20),
  notes: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(200).optional()),
});

export async function saveRoom(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await top();
  if (!supabase) return NO;
  const parsed = Room.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const row = { room_no: d.room_no, capacity: d.capacity, notes: d.notes ?? null };
  const { error } = d.id ? await supabase.from("rooms").update(row).eq("id", d.id) : await supabase.from("rooms").insert(row);
  if (error) return { error: error.code === "23505" ? "এই নম্বরের রুম আগেই আছে।" : error.message };
  return done(d.id ? "সংরক্ষণ হয়েছে" : "রুম যোগ হয়েছে");
}

export async function assignRoom(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await top();
  if (!supabase) return NO;
  const parsed = z
    .object({ member_id: z.uuid("সদস্য বেছে নিন"), room_id: z.uuid("রুম বেছে নিন"), from_date: z.iso.date("তারিখ দিন") })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const dayBefore = new Date(Date.parse(`${d.from_date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  // end the member's current room the day before the move
  await supabase.from("room_assignments").update({ to_date: dayBefore }).eq("member_id", d.member_id).is("to_date", null).lt("from_date", d.from_date);
  await supabase.from("room_assignments").delete().eq("member_id", d.member_id).gte("from_date", d.from_date);
  const { error } = await supabase.from("room_assignments").insert(d);
  if (error) return { error: error.message };
  return done("রুম দেওয়া হয়েছে");
}

export async function leaveRoom(assignmentId: string): Promise<ActionResult> {
  const supabase = await top();
  if (!supabase) return NO;
  const { error } = await supabase.from("room_assignments").update({ to_date: todayBD() }).eq("id", assignmentId);
  if (error) return { error: error.message };
  return done("রুম থেকে সরানো হয়েছে");
}

export async function toggleRoom(id: string, active: boolean): Promise<ActionResult> {
  const supabase = await top();
  if (!supabase) return NO;
  const { error } = await supabase.from("rooms").update({ is_active: active }).eq("id", id);
  if (error) return { error: error.message };
  return done(active ? "রুম চালু হয়েছে" : "রুম বন্ধ করা হয়েছে");
}
