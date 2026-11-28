import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAnonClient } from "@/lib/supabase/anon";

export const GALLERY_CATEGORIES: Record<string, string> = {
  event: "অনুষ্ঠান",
  feast: "ফিস্ট",
  birthday: "জন্মদিন",
  special_food: "বিশেষ খাবার",
  celebration: "উৎসব",
  tour: "ভ্রমণ",
  trip: "পিকনিক",
  other: "অন্যান্য",
};

export type Album = {
  id: string;
  title: string;
  category: string;
  eventDate: string | null;
  description: string | null;
  cover: string | null;
  count: number;
  isPublic: boolean;
};
export type Media = { id: string; kind: "image" | "video"; path: string; caption: string | null };

/** Published albums for the website, newest event first. */
export async function getPublicAlbums(): Promise<Album[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("public");
  const supabase = createAnonClient();
  if (!supabase) return [];
  const { data } = await supabase.rpc("public_gallery_albums");
  return (data ?? []).map((a) => ({
    id: a.id, title: a.title, category: a.category, eventDate: a.event_date, description: a.description,
    cover: a.cover_path, count: Number(a.media_count), isPublic: true,
  }));
}

/** Every album (hidden ones too) for the gallery manager; RLS decides what a viewer can read. */
export async function getAllAlbums(): Promise<Album[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("gallery_albums")
    .select("id, title, category, event_date, description, cover_path, is_public, created_at, gallery_media(id, path, kind, sort_order)")
    .order("event_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  return (data ?? []).map((a) => {
    const media = [...(a.gallery_media ?? [])].sort((x, y) => x.sort_order - y.sort_order);
    return {
      id: a.id, title: a.title, category: a.category, eventDate: a.event_date, description: a.description,
      cover: a.cover_path ?? media.find((m) => m.kind === "image")?.path ?? null, count: media.length, isPublic: a.is_public,
    };
  });
}

/** One published album for the website (cached, visitors' view). */
export async function getPublicAlbum(id: string): Promise<{ album: Album; media: Media[] } | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("public");
  return loadAlbum(createAnonClient(), id);
}

/** One album as the signed-in viewer may see it (hidden albums too, for the gallery manager). */
export async function getAlbum(id: string): Promise<{ album: Album; media: Media[] } | null> {
  return loadAlbum(await createClient(), id);
}

type AnyClient = ReturnType<typeof createAnonClient> | Awaited<ReturnType<typeof createClient>>;

async function loadAlbum(supabase: AnyClient, id: string): Promise<{ album: Album; media: Media[] } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  if (!supabase) return null;
  const { data: a } = await supabase
    .from("gallery_albums")
    .select("id, title, category, event_date, description, cover_path, is_public")
    .eq("id", id)
    .maybeSingle();
  if (!a) return null;
  const { data: media } = await supabase
    .from("gallery_media")
    .select("id, kind, path, caption")
    .eq("album_id", id)
    .order("sort_order")
    .order("created_at");
  const list = (media ?? []) as Media[];
  return {
    album: {
      id: a.id, title: a.title, category: a.category, eventDate: a.event_date, description: a.description,
      cover: a.cover_path ?? list.find((m) => m.kind === "image")?.path ?? null, count: list.length, isPublic: a.is_public,
    },
    media: list,
  };
}
