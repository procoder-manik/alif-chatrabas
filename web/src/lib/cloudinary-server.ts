import "server-only";
import { createHash } from "node:crypto";
import { CLOUDINARY_CLOUD, isCloudinaryPath } from "@/lib/cloudinary";

/**
 * Deletes files from Cloudinary when a photo is replaced or removed on the site.
 * Needs CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET (server only; Vercel → Environment Variables).
 * Without them, or if Cloudinary is unreachable, the file simply stays there — never blocks the user.
 */
export async function deleteFromCloudinary(paths: (string | null | undefined)[]) {
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!key || !secret) return;
  await Promise.all(
    paths.filter(isCloudinaryPath).map(async (path) => {
      const [kind, ...rest] = path!.slice(4).split("/");
      const publicId = rest.join("/");
      const timestamp = Math.floor(Date.now() / 1000).toString();
      // Cloudinary signature: parameters sorted by name, joined with &, then the secret, SHA-1
      const signature = createHash("sha1").update(`invalidate=true&public_id=${publicId}&timestamp=${timestamp}${secret}`).digest("hex");
      const body = new URLSearchParams({ public_id: publicId, invalidate: "true", timestamp, api_key: key, signature });
      try {
        const r = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/${kind === "video" ? "video" : "image"}/destroy`, { method: "POST", body });
        if (!r.ok) console.error("cloudinary delete", publicId, r.status, await r.text());
      } catch (e) {
        console.error("cloudinary delete", publicId, e);
      }
    }),
  );
}
