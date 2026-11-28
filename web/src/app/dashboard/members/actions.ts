"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { canApproveMembers, getViewer } from "@/lib/data/viewer";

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
