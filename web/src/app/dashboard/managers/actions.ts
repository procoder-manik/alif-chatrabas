"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer, isTop } from "@/lib/data/viewer";

const ERR: Record<string, string> = {
  "only admin": "শুধু অ্যাডমিন বা মেস মনিটর দায়িত্ব বদলাতে পারেন।",
  "member not active": "এই সদস্য এখন মেসে সক্রিয় নন।",
  "only admin can open a month": "শুধু অ্যাডমিন বা মেস মনিটর নতুন মাস খুলতে পারেন।",
};
const msg = (m: string) => ERR[m] ?? (m.includes("duplicate key") ? "এই মাস আগেই খোলা হয়েছে।" : m);

async function admin() {
  const viewer = await getViewer();
  if (viewer.demo || !isTop(viewer)) return null;
  return (await createClient())!;
}

const refresh = () => {
  revalidatePath("/dashboard", "layout");
  revalidatePath("/members");
  revalidatePath("/");
};

const optUuid = z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional());

export async function changeMealManager(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await admin();
  if (!supabase) return { error: ERR["only admin"] };
  const parsed = z.object({ period_id: z.uuid(), member_id: optUuid }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "সদস্য বেছে নিন" };
  const { error } = await supabase.rpc("set_meal_manager", { p_period: parsed.data.period_id, p_member: parsed.data.member_id ?? null } as never);
  if (error) return { error: msg(error.message) };
  refresh();
  return { ok: true, message: "মিল ম্যানেজার বদলানো হয়েছে" };
}

export async function assignRole(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await admin();
  if (!supabase) return { error: ERR["only admin"] };
  const parsed = z
    .object({
      role: z.enum(["monitor", "online_manager", "dev_manager"]),
      member_id: optUuid,
      starts_on: z.iso.date("শুরুর তারিখ দিন"),
      note: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(200).optional()),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const { error } = await supabase.rpc("assign_role", { p_role: d.role, p_member: d.member_id ?? null, p_from: d.starts_on, p_note: d.note ?? null } as never);
  if (error) return { error: msg(error.message) };
  refresh();
  return { ok: true, message: d.member_id ? "দায়িত্ব দেওয়া হয়েছে" : "দায়িত্ব খালি করা হয়েছে" };
}

export async function openMonth(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await admin();
  if (!supabase) return { error: ERR["only admin"] };
  const parsed = z
    .object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "মাস বেছে নিন"), member_id: optUuid })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const [y, m] = parsed.data.month.split("-").map(Number);
  const { error } = await supabase.rpc("open_period", { p_year: y, p_month: m, p_meal_manager: parsed.data.member_id ?? null } as never);
  if (error) return { error: msg(error.message) };
  refresh();
  return { ok: true, message: "নতুন মাস খোলা হয়েছে" };
}

export async function decideRoleRequest(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await admin();
  if (!supabase) return { error: ERR["only admin"] };
  const parsed = z
    .object({ request_id: z.uuid(), decision: z.enum(["approve", "reject"]), starts_on: z.iso.date("তারিখ দিন") })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const { error } = await supabase.rpc("decide_role_request", { p_request: d.request_id, p_approve: d.decision === "approve", p_from: d.starts_on });
  if (error) return { error: error.message === "month not open" ? "ওই তারিখের মাস এখনো খোলা হয়নি — আগে মাস খুলুন।" : msg(error.message) };
  refresh();
  return { ok: true, message: d.decision === "approve" ? "দায়িত্ব দেওয়া হয়েছে" : "অনুরোধ বাতিল হয়েছে" };
}
