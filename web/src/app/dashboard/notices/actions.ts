"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer, isManager } from "@/lib/data/viewer";

const optDate = z.preprocess((v) => (v === "" ? undefined : v), z.iso.date().optional());

const Notice = z.object({
  title_bn: z.string().trim().min(3, "শিরোনাম লিখুন"),
  body: z.string().trim().optional(),
  priority: z.enum(["low", "normal", "high", "urgent"]),
  starts_on: optDate,
  expires_on: optDate,
});

const refresh = (message: string): ActionResult => {
  revalidatePath("/dashboard/notices");
  revalidatePath("/");
  return { ok: true, message };
};

/** Bangladesh midnight for a date, as an ISO timestamp. */
const bdMidnight = (d: string) => `${d}T00:00:00+06:00`;

export async function addNotice(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার নোটিশ দিতে পারেন।" };
  const parsed = Notice.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.starts_on && d.expires_on && d.expires_on < d.starts_on) return { error: "শেষ তারিখ শুরুর আগে হতে পারে না।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.from("notices").insert({
    title_bn: d.title_bn,
    body: d.body || null,
    priority: d.priority,
    show_in_ticker: form.get("show_in_ticker") === "on",
    is_public: form.get("is_public") === "on",
    starts_at: d.starts_on ? bdMidnight(d.starts_on) : new Date().toISOString(),
    // visible through the whole expiry day
    expires_at: d.expires_on ? `${d.expires_on}T23:59:59+06:00` : null,
    published_by: viewer.memberId,
  });
  if (error) return { error: error.message };
  return refresh("নোটিশ প্রকাশ হয়েছে");
}

export async function expireNotice(id: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.from("notices").update({ expires_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: error.message };
  return refresh("নোটিশ সরানো হয়েছে");
}

export async function deleteNotice(id: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.from("notices").delete().eq("id", id);
  if (error) return { error: error.message };
  return refresh("মুছে ফেলা হয়েছে");
}
