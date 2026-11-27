"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/data/viewer";

export async function decideLink(id: string, approve: boolean): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.demo || !viewer.roles.includes("admin")) return { error: "শুধু অ্যাডমিন অনুমোদন দিতে পারেন।" };
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("decide_member_link", { p_request: id, p_approve: approve });
  if (error) return { error: error.message === "profile already linked" ? "এই প্রোফাইল ইতোমধ্যে অন্য লগইনের সঙ্গে যুক্ত।" : error.message };
  revalidatePath("/dashboard/members");
  return { ok: true, message: approve ? "অনুমোদন দেওয়া হয়েছে" : "অনুরোধ বাতিল হয়েছে" };
}
