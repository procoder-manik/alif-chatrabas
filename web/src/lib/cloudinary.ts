/**
 * Cloudinary (free plan) holds profile photos, gallery photos/videos and the logo.
 * Uploads go straight from the browser with an unsigned preset, so no secret is needed here.
 * Stored path format: "cld:<image|video>/<public id>".
 */
export const CLOUDINARY_CLOUD = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "x5dkvr1z";
export const CLOUDINARY_PRESET = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || "alif_upload";

export const isCloudinaryPath = (p: string | null | undefined) => !!p && p.startsWith("cld:");

/** Fast delivery URL: best format for the browser (WebP/AVIF), automatic quality, resized to `width`. */
export function cloudinaryUrl(path: string, width?: number) {
  const [kind, ...rest] = path.slice(4).split("/");
  const t = ["f_auto", "q_auto", width ? `c_limit,w_${width}` : null].filter(Boolean).join(",");
  return `https://res.cloudinary.com/${CLOUDINARY_CLOUD}/${kind === "video" ? "video" : "image"}/upload/${t}/${rest.join("/")}`;
}

/** Uploads one file and returns the path to save in the database. */
export async function uploadToCloudinary(file: File, tag: string): Promise<string> {
  const kind = file.type.startsWith("video/") ? "video" : "image";
  const body = new FormData();
  body.append("file", file);
  body.append("upload_preset", CLOUDINARY_PRESET);
  body.append("tags", tag);
  const r = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/${kind}/upload`, { method: "POST", body });
  const j = (await r.json().catch(() => ({}))) as { public_id?: string; resource_type?: string; error?: { message?: string } };
  if (!r.ok || !j.public_id) throw new Error(j.error?.message || "আপলোড হয়নি");
  return `cld:${j.resource_type === "video" ? "video" : "image"}/${j.public_id}`;
}
