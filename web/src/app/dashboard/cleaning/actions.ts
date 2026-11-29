"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer, isManager } from "@/lib/data/viewer";

const done = (message: string): ActionResult => {
  revalidatePath("/dashboard", "layout");
  revalidatePath("/");
  return { ok: true, message };
};

/** The assigned member (or a manager) marks a toilet as cleaned. */
export async function markCleaned(id: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("mark_cleaning_done", { p_duty: id });
  if (error) return { error: "শুধু যাঁর দায়িত্ব তিনি বা ম্যানেজার সম্পন্ন করতে পারেন।" };
  return done("সম্পন্ন হয়েছে");
}

export async function markMissed(id: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.from("cleaning_duties").update({ status: "missed" }).eq("id", id).eq("status", "assigned");
  if (error) return { error: error.message };
  return done("মিস হিসেবে চিহ্নিত");
}

const Reassign = z.object({ id: z.uuid(), member_id: z.uuid("নতুন সদস্য বাছাই করুন"), note: z.string().trim().optional() });

/** Someone else takes the turn: the old duty stays as history ("বদলি"), a new one is created. */
export async function reassignDuty(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার বদলি দিতে পারেন।" };
  const parsed = Reassign.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = (await createClient())!;
  const { data: old } = await supabase.from("cleaning_duties").select("duty_date, toilet_id, member_id, status").eq("id", parsed.data.id).single();
  if (!old) return { error: "দায়িত্ব পাওয়া যায়নি।" };
  if (old.member_id === parsed.data.member_id) return { error: "একই সদস্য বাছাই করেছেন।" };
  if (old.status === "done") return { error: "সম্পন্ন দায়িত্ব বদলি করা যায় না।" };

  const fr = await supabase.from("cleaning_duties").update({ status: "reassigned", note: parsed.data.note || null }).eq("id", parsed.data.id);
  if (fr.error) return { error: fr.error.message };
  const { data: fresh, error } = await supabase
    .from("cleaning_duties")
    .insert({ duty_date: old.duty_date, toilet_id: old.toilet_id, member_id: parsed.data.member_id, created_by: viewer.memberId })
    .select("id")
    .single();
  if (error || !fresh) return { error: error?.message ?? "বদলি হয়নি" };
  await supabase.from("cleaning_duties").update({ replaced_by_id: fresh.id }).eq("id", parsed.data.id);
  return done("বদলি হয়েছে");
}

const Generate = z.object({ from: z.iso.date("শুরুর তারিখ দিন"), weeks: z.coerce.number().int().min(1).max(12) });

/** Next weeks of turns — whoever cleaned longest ago goes first. */
export async function generateCleaning(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const parsed = Generate.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = (await createClient())!;
  const { data, error } = await supabase.rpc("generate_cleaning_schedule", { p_first_date: parsed.data.from, p_weeks: parsed.data.weeks });
  if (error) return { error: error.message };
  return done(data ? `${data} টি পালা তৈরি হয়েছে` : "নতুন কোনো পালা যোগ হয়নি (ওই দিনগুলোতে আগেই আছে)");
}

/** The member reports a cleaned toilet (date and toilet number). A manager approves it later. */
export async function reportCleaned(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড।" };
  const parsed = z
    .object({ id: z.uuid(), done_on: z.iso.date("তারিখ দিন"), toilet_id: z.coerce.number().int().min(1) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("report_cleaning_done", {
    p_duty: parsed.data.id, p_done_on: parsed.data.done_on, p_toilet: parsed.data.toilet_id,
  });
  if (error) return { error: error.message.includes("future") ? "ভবিষ্যতের তারিখ দেওয়া যাবে না।" : "শুধু যাঁর দায়িত্ব তিনি বা ম্যানেজার পারবেন।" };
  return done(isManager(viewer) ? "সম্পন্ন ও অনুমোদিত" : "সম্পন্ন হয়েছে — ম্যানেজার অনুমোদন দেবেন");
}

export async function decideCleaning(id: string, approve: boolean): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("decide_cleaning", { p_duty: id, p_approve: approve });
  if (error) return { error: "আগেই সিদ্ধান্ত হয়ে গেছে।" };
  return done(approve ? "অনুমোদিত" : "ফেরত পাঠানো হয়েছে");
}
