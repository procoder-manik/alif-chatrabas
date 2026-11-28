"use server";

import { revalidatePath } from "next/cache";
import { deleteFromCloudinary } from "@/lib/cloudinary-server";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/components/forms";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/data/viewer";

const CATS = ["event", "feast", "birthday", "special_food", "celebration", "tour", "trip", "other"] as const;

const AlbumForm = z.object({
  title: z.string().trim().min(2, "অ্যালবামের নাম লিখুন").max(120),
  category: z.enum(CATS, "ধরন বেছে নিন"),
  event_date: z.preprocess((v) => (v === "" ? undefined : v), z.iso.date().optional()),
  description: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(1000).optional()),
});

async function staff() {
  const viewer = await getViewer();
  if (viewer.demo || !(viewer.roles.includes("admin") || viewer.roles.includes("monitor"))) return null;
  return { viewer, supabase: (await createClient())! };
}

const refresh = (id?: string) => {
  revalidatePath("/dashboard/gallery");
  if (id) revalidatePath(`/dashboard/gallery/${id}`);
  revalidatePath("/gallery", "layout");
};

export async function createAlbum(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const s = await staff();
  if (!s) return { error: "শুধু অ্যাডমিন ও মনিটর গ্যালারি সাজাতে পারেন।" };
  const parsed = AlbumForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const { data, error } = await s.supabase
    .from("gallery_albums")
    .insert({ title: d.title, category: d.category, event_date: d.event_date ?? null, description: d.description ?? null, is_public: form.get("is_public") === "on", created_by: s.viewer.memberId })
    .select("id")
    .single();
  if (error) return { error: error.message };
  refresh();
  redirect(`/dashboard/gallery/${data.id}`);
}

export async function updateAlbum(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const s = await staff();
  if (!s) return { error: "শুধু অ্যাডমিন ও মনিটর।" };
  const id = String(form.get("id"));
  const parsed = AlbumForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const { error } = await s.supabase
    .from("gallery_albums")
    .update({ title: d.title, category: d.category, event_date: d.event_date ?? null, description: d.description ?? null, is_public: form.get("is_public") === "on" })
    .eq("id", id);
  if (error) return { error: error.message };
  refresh(id);
  return { ok: true, message: "সংরক্ষণ হয়েছে" };
}

/** Rows for files the browser already uploaded to gallery/<albumId>/… */
export async function addMedia(albumId: string, files: { path: string; kind: "image" | "video" }[]): Promise<ActionResult> {
  const s = await staff();
  if (!s) return { error: "শুধু অ্যাডমিন ও মনিটর।" };
  if (!files.length || files.some((f) => !f.path.startsWith(`${albumId}/`) && !/^cld:(image|video)\/[\w/-]{6,200}$/.test(f.path))) return { error: "ভুল ফাইল।" };
  const { count } = await s.supabase.from("gallery_media").select("id", { count: "exact", head: true }).eq("album_id", albumId);
  const { error } = await s.supabase
    .from("gallery_media")
    .insert(files.map((f, i) => ({ album_id: albumId, path: f.path, kind: f.kind, sort_order: (count ?? 0) + i, uploaded_by: s.viewer.memberId })));
  if (error) return { error: error.message };
  refresh(albumId);
  return { ok: true, message: `${files.length}টি ফাইল যোগ হয়েছে` };
}

export async function setCover(albumId: string, path: string): Promise<ActionResult> {
  const s = await staff();
  if (!s) return { error: "শুধু অ্যাডমিন ও মনিটর।" };
  const { error } = await s.supabase.from("gallery_albums").update({ cover_path: path }).eq("id", albumId);
  if (error) return { error: error.message };
  refresh(albumId);
  return { ok: true, message: "প্রচ্ছদ বদলানো হয়েছে" };
}

export async function setCaption(albumId: string, mediaId: string, caption: string): Promise<ActionResult> {
  const s = await staff();
  if (!s) return { error: "শুধু অ্যাডমিন ও মনিটর।" };
  const { error } = await s.supabase.from("gallery_media").update({ caption: caption.trim().slice(0, 200) || null }).eq("id", mediaId);
  if (error) return { error: error.message };
  refresh(albumId);
  return { ok: true };
}

export async function deleteMedia(albumId: string, mediaId: string): Promise<ActionResult> {
  const s = await staff();
  if (!s) return { error: "শুধু অ্যাডমিন ও মনিটর।" };
  const { data: m } = await s.supabase.from("gallery_media").select("path").eq("id", mediaId).single();
  if (!m) return { error: "ছবি পাওয়া যায়নি।" };
  const { error } = await s.supabase.from("gallery_media").delete().eq("id", mediaId);
  if (error) return { error: error.message };
  if (m.path.startsWith("cld:")) await deleteFromCloudinary([m.path]);
  else await s.supabase.storage.from("gallery").remove([m.path]);
  await s.supabase.from("gallery_albums").update({ cover_path: null }).eq("id", albumId).eq("cover_path", m.path);
  refresh(albumId);
  return { ok: true, message: "ছবি মুছে ফেলা হয়েছে" };
}

export async function deleteAlbum(albumId: string): Promise<ActionResult> {
  const s = await staff();
  if (!s) return { error: "শুধু অ্যাডমিন ও মনিটর।" };
  const { data: media } = await s.supabase.from("gallery_media").select("path").eq("album_id", albumId);
  const { error } = await s.supabase.from("gallery_albums").delete().eq("id", albumId);
  if (error) return { error: error.message };
  const stored = (media ?? []).map((m) => m.path).filter((p) => !p.startsWith("cld:"));
  if (stored.length) await s.supabase.storage.from("gallery").remove(stored);
  await deleteFromCloudinary((media ?? []).map((m) => m.path));
  refresh();
  redirect("/dashboard/gallery");
}
