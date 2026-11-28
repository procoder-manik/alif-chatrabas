"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/data/viewer";

export type RuleState = { ok?: boolean; error?: string };

const Text = z.object({
  id: z.uuid().optional().or(z.literal("")),
  text_bn: z.string().trim().min(3, "নিয়মটি লিখুন"),
  text_en: z.string().trim().optional(),
});

async function client() {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড: ডাটাবেস যুক্ত হলে নিয়ম সংরক্ষণ হবে।" } as const;
  if (!viewer.roles.some((r) => r === "admin" || r === "monitor")) return { error: "শুধু অ্যাডমিন বা মনিটর নিয়ম বদলাতে পারেন।" } as const;
  return { supabase: (await createClient())!, viewer } as const;
}

function done(): RuleState {
  revalidatePath("/rules");
  revalidatePath("/dashboard/rules");
  return { ok: true };
}

/** Add a new rule at the end, or edit the text of an existing one. */
export async function saveRule(_prev: RuleState, form: FormData): Promise<RuleState> {
  const c = await client();
  if ("error" in c) return { error: c.error };
  const parsed = Text.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { id, text_bn, text_en } = parsed.data;
  const row = { text_bn, text_en: text_en || null, updated_by: c.viewer.memberId, updated_at: new Date().toISOString() };

  if (id) {
    const { error } = await c.supabase.from("mess_rules").update(row).eq("id", id);
    if (error) return { error: error.message };
  } else {
    const { data: last } = await c.supabase
      .from("mess_rules").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const { error } = await c.supabase.from("mess_rules").insert({ ...row, sort_order: (last?.sort_order ?? 0) + 1 });
    if (error) return { error: error.message };
  }
  return done();
}

/** Hide or show a rule (never deleted, so the history stays in the audit log). */
export async function setRuleActive(id: string, active: boolean): Promise<RuleState> {
  const c = await client();
  if ("error" in c) return { error: c.error };
  const { error } = await c.supabase.from("mess_rules").update({ is_active: active, updated_by: c.viewer.memberId }).eq("id", id);
  return error ? { error: error.message } : done();
}

/** Swap a rule with its neighbour above or below. */
export async function moveRule(id: string, direction: "up" | "down"): Promise<RuleState> {
  const c = await client();
  if ("error" in c) return { error: c.error };
  const { data: rules } = await c.supabase.from("mess_rules").select("id, sort_order").order("sort_order");
  const list = rules ?? [];
  const i = list.findIndex((r) => r.id === id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return { ok: true };
  const [a, b] = [list[i], list[j]];
  const r1 = await c.supabase.from("mess_rules").update({ sort_order: b.sort_order }).eq("id", a.id);
  const r2 = await c.supabase.from("mess_rules").update({ sort_order: a.sort_order }).eq("id", b.id);
  const error = r1.error ?? r2.error;
  return error ? { error: error.message } : done();
}
