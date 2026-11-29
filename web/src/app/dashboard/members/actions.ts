"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { canApproveMembers, getViewer, isTop } from "@/lib/data/viewer";

export async function decideLink(id: string, approve: boolean): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !canApproveMembers(viewer)) return { error: "শুধু অ্যাডমিন, মেস মনিটর, মিল ম্যানেজার বা অনলাইন ম্যানেজার অনুমোদন দিতে পারেন।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("decide_member_link", { p_request: id, p_approve: approve });
  if (error) return { error: error.message === "profile already linked" ? "এই প্রোফাইল ইতোমধ্যে অন্য লগইনের সঙ্গে যুক্ত।" : error.message };
  revalidatePath("/dashboard/members");
  return { ok: true, message: approve ? "অনুমোদন দেওয়া হয়েছে" : "অনুরোধ বাতিল হয়েছে" };
}

const optText = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(300).optional());
const Contact = z.object({
  kind: z.enum(["owner", "khala", "other"]),
  name: z.string().trim().min(2, "নাম লিখুন").max(80),
  title_bn: optText,
  phone: optText,
  address: optText,
  note: optText,
  since: z.preprocess((v) => (v === "" ? undefined : v), z.iso.date().optional()),
});

async function contactEditor() {
  const viewer = await getViewer();
  if (viewer.demo || !(viewer.roles.includes("admin") || viewer.roles.includes("monitor"))) return null;
  return (await createClient())!;
}

export async function saveContact(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await contactEditor();
  if (!supabase) return { error: "শুধু অ্যাডমিন ও মেস মনিটর।" };
  const parsed = Contact.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const row = {
    kind: d.kind, name: d.name, title_bn: d.title_bn ?? null, phone: d.phone ?? null, address: d.address ?? null,
    note: d.note ?? null, since: d.since ?? null, show_phone: form.get("show_phone") === "on",
  };
  const id = form.get("id");
  const { error } = id ? await supabase.from("mess_contacts").update(row).eq("id", String(id)) : await supabase.from("mess_contacts").insert(row);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/members");
  revalidatePath("/members");
  revalidatePath("/contact");
  return { ok: true, message: "সংরক্ষণ হয়েছে" };
}

export async function deleteContact(id: string): Promise<ActionResult> {
  const supabase = await contactEditor();
  if (!supabase) return { error: "শুধু অ্যাডমিন ও মেস মনিটর।" };
  const { error } = await supabase.from("mess_contacts").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/members");
  revalidatePath("/members");
  return { ok: true };
}

const ACCOUNT_ERRORS: Record<string, string> = {
  "only admin": "শুধু অ্যাডমিন বা মেস মনিটর পারবেন।",
  "not yourself": "নিজের অ্যাকাউন্ট এখান থেকে সরানো যায় না।",
  "admin account": "অ্যাডমিনের অ্যাকাউন্ট শুধু অ্যাডমিন সরাতে পারেন।",
  "account not found": "অ্যাকাউন্টটি আর নেই।",
};
const accountError = (m: string) => Object.entries(ACCOUNT_ERRORS).find(([k]) => m.includes(k))?.[1] ?? m;

/** Free the member profile from this login (the login stays and can request again). */
export async function unlinkAccount(userId: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("admin_unlink_account", { p_user: userId });
  if (error) return { error: accountError(error.message) };
  revalidatePath("/dashboard/members");
  revalidatePath("/members");
  return { ok: true, message: "সংযোগ খুলে দেওয়া হয়েছে — নামটি এখন আবার বেছে নেওয়া যাবে" };
}

/** Delete the login completely (database too). Ledger history of the member stays. */
export async function deleteAccount(userId: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo) return { error: "ডেমো মোড।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("admin_delete_account", { p_user: userId });
  if (error) return { error: accountError(error.message) };
  revalidatePath("/dashboard/members");
  revalidatePath("/members");
  return { ok: true, message: "অ্যাকাউন্ট মুছে ফেলা হয়েছে" };
}

// ---------------------------------------------------------------------------
// Members join and leave (admin / mess monitor)
// ---------------------------------------------------------------------------
const opt = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(max).optional());
const optNum = (max: number) => z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().min(0).max(max).optional());
const MemberForm = z.object({
  full_name: z.string().trim().min(2, "নাম লিখুন").max(80),
  phone: opt(20),
  email: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.email("সঠিক ইমেইল দিন").optional()),
  institution: opt(120),
  education: opt(120),
  blood_group: opt(4),
  home_address: opt(200),
  joined_on: z.iso.date("যোগদানের তারিখ দিন"),
  rent_amount: optNum(100000),
  rice_lunch_pots: optNum(5),
  rice_night_pots: optNum(5),
});

async function topClient() {
  const viewer = await getViewer();
  if (viewer.demo || !isTop(viewer)) return null;
  return (await createClient())!;
}
const NOT_TOP = { error: "শুধু অ্যাডমিন বা মেস মনিটর।" };
const refreshMembers = () => {
  revalidatePath("/dashboard", "layout");
  revalidatePath("/members");
  revalidatePath("/");
};

export async function addMember(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await topClient();
  if (!supabase) return NOT_TOP;
  const parsed = MemberForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const { data: last } = await supabase.from("members").select("display_order").order("display_order", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("members").insert({
    full_name: d.full_name, phone: d.phone ?? null, email: d.email ?? null, institution: d.institution ?? null,
    education: d.education ?? null, blood_group: d.blood_group ?? null, home_address: d.home_address ?? null,
    joined_on: d.joined_on, rent_amount: d.rent_amount ?? null,
    rice_lunch_pots: d.rice_lunch_pots ?? 1, rice_night_pots: d.rice_night_pots ?? 1,
    member_type: "boarder", status: "active", display_order: (last?.display_order ?? 0) + 1,
  });
  if (error) return { error: error.message };
  refreshMembers();
  return { ok: true, message: `${d.full_name} যুক্ত হয়েছেন` };
}

export async function updateMember(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await topClient();
  if (!supabase) return NOT_TOP;
  const id = z.uuid().safeParse(form.get("id"));
  const parsed = MemberForm.safeParse(Object.fromEntries(form));
  if (!id.success) return { error: "সদস্য পাওয়া যায়নি।" };
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const { error } = await supabase.from("members").update({
    full_name: d.full_name, phone: d.phone ?? null, email: d.email ?? null, institution: d.institution ?? null,
    education: d.education ?? null, blood_group: d.blood_group ?? null, home_address: d.home_address ?? null,
    joined_on: d.joined_on, rent_amount: d.rent_amount ?? null,
    ...(d.rice_lunch_pots != null ? { rice_lunch_pots: d.rice_lunch_pots } : {}),
    ...(d.rice_night_pots != null ? { rice_night_pots: d.rice_night_pots } : {}),
    updated_at: new Date().toISOString(),
  }).eq("id", id.data);
  if (error) return { error: error.message };
  refreshMembers();
  return { ok: true, message: "তথ্য সংরক্ষিত হয়েছে" };
}

export async function leaveMember(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await topClient();
  if (!supabase) return NOT_TOP;
  const parsed = z.object({ id: z.uuid(), left_on: z.iso.date("শেষ দিনের তারিখ দিন") }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { data, error } = await supabase.rpc("member_leave", { p_member: parsed.data.id, p_left_on: parsed.data.left_on });
  if (error) return { error: error.message };
  refreshMembers();
  return { ok: true, message: data ? `প্রাক্তন সদস্য করা হয়েছে — সামনের ${data}টি দায়িত্ব খালি হয়েছে, বাজার ও টয়লেট পাতা থেকে বদলি দিন` : "প্রাক্তন সদস্য করা হয়েছে" };
}

export async function rejoinMember(id: string): Promise<ActionResult> {
  const supabase = await topClient();
  if (!supabase) return NOT_TOP;
  const { error } = await supabase.rpc("member_rejoin", { p_member: id });
  if (error) return { error: error.message };
  refreshMembers();
  return { ok: true, message: "আবার বর্তমান সদস্য করা হয়েছে" };
}

export async function deleteMember(id: string): Promise<ActionResult> {
  const supabase = await topClient();
  if (!supabase) return NOT_TOP;
  const { error } = await supabase.rpc("member_delete", { p_member: id });
  if (error) {
    return { error: "এই সদস্যের হিসাবের ইতিহাস আছে (মিল, জমা, দায়িত্ব বা লগইন), তাই মোছা যাবে না — ‘মেস ছেড়েছেন’ করুন।" };
  }
  refreshMembers();
  return { ok: true, message: "মুছে ফেলা হয়েছে" };
}
