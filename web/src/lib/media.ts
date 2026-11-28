import { SUPABASE_URL } from "@/lib/supabase/config";
import { cloudinaryUrl, isCloudinaryPath } from "@/lib/cloudinary";

/** Public file URL: Cloudinary ("cld:…", resized to `width`) or a public Supabase bucket (older files). */
export function publicUrl(bucket: "avatars" | "gallery" | "bills", path: string | null | undefined, width?: number) {
  if (path && isCloudinaryPath(path)) return cloudinaryUrl(path, width);
  if (!path || !SUPABASE_URL) return null;
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

export type Socials = { facebook?: string; instagram?: string; x?: string; linkedin?: string; youtube?: string };
export const SOCIAL_KEYS: { key: keyof Socials; label: string; placeholder: string }[] = [
  { key: "facebook", label: "ফেসবুক", placeholder: "https://facebook.com/…" },
  { key: "instagram", label: "ইনস্টাগ্রাম", placeholder: "https://instagram.com/…" },
  { key: "x", label: "এক্স (টুইটার)", placeholder: "https://x.com/…" },
  { key: "linkedin", label: "লিংকডইন", placeholder: "https://linkedin.com/in/…" },
  { key: "youtube", label: "ইউটিউব", placeholder: "https://youtube.com/@…" },
];

export function readSocials(v: unknown): Socials {
  if (!v || typeof v !== "object") return {};
  const out: Socials = {};
  for (const { key } of SOCIAL_KEYS) {
    const s = (v as Record<string, unknown>)[key];
    if (typeof s === "string" && /^https?:\/\//.test(s)) out[key] = s;
  }
  return out;
}

/** WhatsApp chat link from a Bangladeshi number ("01712…" → wa.me/8801712…). */
export function whatsappLink(phone: string) {
  const d = phone.replace(/\D/g, "");
  return `https://wa.me/${d.startsWith("880") ? d : d.startsWith("0") ? `88${d}` : d}`;
}
