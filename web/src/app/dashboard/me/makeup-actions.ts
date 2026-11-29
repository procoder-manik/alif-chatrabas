"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer, isManager } from "@/lib/data/viewer";

const Req = z.object({
  kind: z.enum(["cleaning", "market"]),
  duty_id: z.uuid(),
  date: z.preprocess((v) => (v === "" ? undefined : v), z.iso.date().optional()),
  note: z.string().trim().max(200).optional(),
  replacement: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
  swap: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
});

/** A member asks to make up a missed toilet turn or market day on a new date. */
export async function requestMakeup(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড।" };
  const parsed = Req.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("request_duty_makeup", { p_kind: d.kind, p_duty: d.duty_id, p_date: d.date ?? null as unknown as string, p_note: d.note ?? "", p_replacement: d.replacement, p_swap: d.swap });
  if (error) {
    const m = error.message;
    return {
      error: m.includes("bad swap") ? "বাছাই করা তারিখটি আর ওই সদস্যের নেই — আবার বাছুন।"
        : m.includes("nothing asked") ? "বদলি কে করবেন, বা আপনি কোন তারিখে করবেন — অন্তত একটি দিন।"
        : m.includes("date in the past") ? "আজ বা সামনের কোনো তারিখ দিন।"
        : m.includes("duplicate") ? "এই দায়িত্বের জন্য আগেই আবেদন করা আছে — অনুমোদনের অপেক্ষায়।"
        : m.includes("not open") ? "এই দায়িত্বটি আর বদলানো যায় না।"
        : m.includes("same date") ? "আগের তারিখ ছাড়া অন্য একটি তারিখ দিন।"
        : m.includes("bad replacement") ? "বদলি হিসেবে অন্য একজন বর্তমান সদস্য বাছুন।"
        : m,
    };
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "আবেদন পাঠানো হয়েছে — ম্যানেজার অনুমোদন দিলে দায়িত্ব নতুন তারিখে যাবে, জরিমানা হবে না" };
}

/** Manager approves or declines a make-up request. */
export async function decideMakeup(id: string, approve: boolean, note?: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !isManager(viewer)) return { error: "শুধু ম্যানেজার।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("decide_duty_makeup_note", { p_request: id, p_approve: approve, p_note: (note ?? "").slice(0, 300) });
  if (error) {
    const m = error.message;
    return {
      error: m.includes("swap gone") ? "যাঁর সঙ্গে অদলবদল, তাঁর ওই তারিখটি আর নেই — আবেদন বাতিল করুন।"
        : m.includes("swap clash") ? "অদলবদলে একজন একই দিনে দুবার পড়ছেন — বাজার পাতা থেকে হাতে ঠিক করুন।"
        : m.includes("slot taken") ? "ওই তারিখে ওই টয়লেট অন্য কারও — টয়লেট পাতা থেকে হাতে বদলান, বা আবেদন বাতিল করুন।"
        : m.includes("no market day") ? "ওই তারিখে কোনো বাজারের দিন নেই — আগে বাজার পাতায় দিনটি যোগ করুন।"
        : m.includes("not allowed") ? "এই অনুমতি আপনার নেই।"
        : m,
    };
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: approve ? "অনুমোদিত — দায়িত্ব নতুন তারিখে গেছে" : "আবেদন বাতিল হয়েছে" };
}
