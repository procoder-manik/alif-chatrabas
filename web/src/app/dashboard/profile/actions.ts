"use server";

import { revalidatePath } from "next/cache";
import { deleteFromCloudinary } from "@/lib/cloudinary-server";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/data/viewer";
import { BLOOD_GROUPS, SOCIAL_KEYS } from "@/lib/media";
import { REQUESTABLE_ROLES } from "@/lib/roles";

const opt = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : typeof v === "string" ? v.trim() : v), z.string().optional());
const optUrl = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : typeof v === "string" ? v.trim() : v),
  z.string().regex(/^https?:\/\/\S+$/, "লিংক https:// দিয়ে শুরু হতে হবে").max(300).optional(),
);
const phone = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : typeof v === "string" ? v.replace(/[\s-]/g, "") : v),
  z.string().regex(/^(\+?88)?01\d{9}$/, "সঠিক মোবাইল নম্বর দিন (যেমন ০১৭১২৩৪৫৬৭৮)").optional(),
);

const Profile = z.object({
  phone,
  whatsapp: phone,
  email: z.preprocess((v) => (v === "" ? undefined : v), z.email("সঠিক ইমেইল দিন").optional()),
  education: opt,
  institution: opt,
  bio: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(300, "পরিচিতি ৩০০ অক্ষরের মধ্যে লিখুন").optional()),
  blood_group: z.preprocess((v) => (v === "" ? undefined : v), z.enum(BLOOD_GROUPS).optional()),
  home_address: opt,
  facebook: optUrl,
  instagram: optUrl,
  x: optUrl,
  linkedin: optUrl,
  youtube: optUrl,
});

/** Bangla digits → ASCII, so "০১৭…" typed on a Bangla keyboard still validates. */
const ascii = (s: string) => s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));

export async function saveProfile(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমোতে সংরক্ষণ হয় না।" };
  const raw = Object.fromEntries(form);
  for (const k of ["phone", "whatsapp"]) if (typeof raw[k] === "string") raw[k] = ascii(raw[k] as string);
  const parsed = Profile.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const socials = Object.fromEntries(SOCIAL_KEYS.map(({ key }) => [key, d[key]]).filter(([, v]) => v));
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("update_my_profile", {
    p_phone: d.phone ?? null,
    p_whatsapp: d.whatsapp ?? null,
    p_email: d.email ?? null,
    p_education: d.education ?? null,
    p_institution: d.institution ?? null,
    p_bio: d.bio ?? null,
    p_socials: socials,
    p_blood_group: d.blood_group ?? null,
    p_home_address: d.home_address ?? null,
    p_show_contact_public: form.get("show_contact_public") === "on",
  } as never); // generated types do not allow null arguments; SQL accepts them
  if (error) return { error: error.message };
  revalidatePath("/dashboard/profile");
  revalidatePath("/members");
  return { ok: true, message: "প্রোফাইল সংরক্ষণ হয়েছে" };
}

const Private = z.object({
  nid_number: z.preprocess((v) => (v === "" ? undefined : typeof v === "string" ? ascii(v).replace(/\s/g, "") : v), z.string().regex(/^\d{10}$|^\d{13}$|^\d{17}$/, "NID নম্বর ১০, ১৩ বা ১৭ অঙ্কের হয়").optional()),
  guardian_name: opt,
  guardian_phone: phone,
});

export async function savePrivate(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমোতে সংরক্ষণ হয় না।" };
  const raw = Object.fromEntries(form);
  if (typeof raw.guardian_phone === "string") raw.guardian_phone = ascii(raw.guardian_phone);
  const parsed = Private.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = (await createClient())!;
  const { error } = await supabase.from("member_private").upsert({
    member_id: viewer.memberId,
    nid_number: parsed.data.nid_number ?? null,
    guardian_name: parsed.data.guardian_name ?? null,
    guardian_phone: parsed.data.guardian_phone ?? null,
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: error.message };
  revalidatePath("/dashboard/profile");
  return { ok: true, message: "গোপন তথ্য সংরক্ষণ হয়েছে" };
}

/** After the browser uploaded a new photo into avatars/<memberId>/…, point the profile at it and drop the old file. */
export async function setPhoto(path: string | null): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমোতে সংরক্ষণ হয় না।" };
  if (path && !path.startsWith(`${viewer.memberId}/`) && !/^cld:image\/[\w/-]{6,200}$/.test(path)) return { error: "ভুল ফাইল।" };
  const supabase = (await createClient())!;
  const { data: old } = await supabase.from("members").select("photo_path").eq("id", viewer.memberId).single();
  const { error } = await supabase.rpc("set_my_photo", { p_path: path } as never);
  if (error) return { error: error.message };
  if (old?.photo_path && old.photo_path !== path) {
    if (old.photo_path.startsWith("cld:")) await deleteFromCloudinary([old.photo_path]);
    else await supabase.storage.from("avatars").remove([old.photo_path]);
  }
  revalidatePath("/dashboard", "layout");
  revalidatePath("/members");
  return { ok: true, message: path ? "ছবি বদলানো হয়েছে" : "ছবি সরানো হয়েছে" };
}

export async function setNid(path: string | null): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমোতে সংরক্ষণ হয় না।" };
  if (path && !path.startsWith(`${viewer.memberId}/`)) return { error: "ভুল ফাইল।" };
  const supabase = (await createClient())!;
  const { data: old } = await supabase.from("member_private").select("nid_photo_path").eq("member_id", viewer.memberId).maybeSingle();
  const { error } = await supabase
    .from("member_private")
    .upsert({ member_id: viewer.memberId, nid_photo_path: path, updated_at: new Date().toISOString() });
  if (error) return { error: error.message };
  if (old?.nid_photo_path && old.nid_photo_path !== path) await supabase.storage.from("nid").remove([old.nid_photo_path]);
  revalidatePath("/dashboard/profile");
  return { ok: true, message: path ? "NID আপলোড হয়েছে" : "NID সরানো হয়েছে" };
}

export async function requestRole(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমোতে সংরক্ষণ হয় না।" };
  const parsed = z
    .object({ role: z.enum(REQUESTABLE_ROLES, "দায়িত্ব বেছে নিন"), note: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(200).optional()) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("request_role", { p_role: parsed.data.role, p_note: parsed.data.note ?? null } as never);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/profile");
  revalidatePath("/dashboard/managers");
  return { ok: true, message: "অনুরোধ অ্যাডমিনের কাছে পাঠানো হয়েছে" };
}

export async function cancelRoleRequest(id: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমোতে সংরক্ষণ হয় না।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("cancel_role_request", { p_request: id });
  if (error) return { error: error.message };
  revalidatePath("/dashboard/profile");
  return { ok: true };
}
