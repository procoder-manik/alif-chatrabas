"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer, isTop } from "@/lib/data/viewer";

const Number_ = z.object({
  label: z.string().trim().min(1, "প্রতিটি নম্বরের পরিচয় লিখুন (যেমন: মেস মালিক)").max(40),
  number: z.string().trim().regex(/^\+?[0-9০-৯][0-9০-৯\s-]{5,18}$/, "সঠিক ফোন নম্বর দিন"),
  whatsapp: z.boolean().default(false),
  public: z.boolean().default(false),
});

async function top() {
  const viewer = await getViewer();
  if (viewer.demo || !isTop(viewer)) return null;
  return (await createClient())!;
}

const refreshSite = () => {
  revalidatePath("/", "layout");
  revalidatePath("/dashboard/settings");
};

export async function saveSiteInfo(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await top();
  if (!supabase) return { error: "শুধু অ্যাডমিন বা মেস মনিটর।" };
  let numbers: unknown;
  try {
    numbers = JSON.parse(String(form.get("numbers") ?? "[]"));
  } catch {
    return { error: "নম্বরগুলো পড়া যায়নি।" };
  }
  const list = z.array(Number_).max(12).safeParse(numbers);
  if (!list.success) return { error: list.error.issues[0].message };
  const parsed = z
    .object({
      address: z.string().trim().min(3, "ঠিকানা লিখুন").max(200),
      location: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(300).optional()),
      map_url: z.preprocess((v) => (v === "" ? undefined : v), z.url({ protocol: /^https?$/, error: "ম্যাপের লিংক https:// দিয়ে শুরু হবে" }).optional()),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const { error } = await supabase.rpc("update_site_info", {
    p_address: d.address, p_location: d.location ?? null, p_map_url: d.map_url ?? null, p_numbers: list.data,
  } as never);
  if (error) return { error: error.message };
  refreshSite();
  return { ok: true, message: "সংরক্ষণ হয়েছে — ওয়েবসাইটে দেখাচ্ছে" };
}

/** The browser uploaded the logo to gallery/site/…; point the site at it and drop the old file. */
export async function setLogo(path: string | null): Promise<ActionResult> {
  const supabase = await top();
  if (!supabase) return { error: "শুধু অ্যাডমিন বা মেস মনিটর।" };
  if (path && !path.startsWith("site/")) return { error: "ভুল ফাইল।" };
  const { data: old } = await supabase.from("mess_settings").select("logo_path").eq("id", 1).single();
  const { error } = await supabase.rpc("set_site_logo", { p_path: path } as never);
  if (error) return { error: error.message };
  if (old?.logo_path && old.logo_path !== path) await supabase.storage.from("gallery").remove([old.logo_path]);
  refreshSite();
  return { ok: true, message: path ? "লোগো বদলানো হয়েছে" : "লোগো সরানো হয়েছে" };
}

/** Loading screen: show a line of Allah's names, or a plain "please wait". */
export async function setLoaderNames(on: boolean): Promise<ActionResult> {
  const supabase = await top();
  if (!supabase) return { error: "শুধু অ্যাডমিন বা মেস মনিটর।" };
  const { error } = await supabase.rpc("set_loader_names", { p_on: on });
  if (error) return { error: error.message };
  refreshSite();
  return { ok: true, message: on ? "লোডিংয়ে আল্লাহর গুণবাচক নাম দেখাবে" : "লোডিংয়ে সাধারণ লেখা দেখাবে" };
}
