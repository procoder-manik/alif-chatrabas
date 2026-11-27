"use client";

/**
 * Shrinks a photo in the browser before upload (phone photos are often 4–8 MB).
 * Returns a WebP no larger than `max` px on its longest side; other files pass through unchanged.
 */
export async function shrinkImage(file: File, max = 1600, quality = 0.85): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
  } catch {
    return file;
  }
}

export const extOf = (f: File) => (f.type === "image/webp" ? "webp" : f.type === "image/png" ? "png" : f.type === "application/pdf" ? "pdf" : f.type === "video/mp4" ? "mp4" : "jpg");
