"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Play, X } from "lucide-react";
import { publicUrl } from "@/lib/media";

export type GalleryItem = { id: string; kind: "image" | "video"; path: string; caption: string | null };

/** Photo grid with a full-screen viewer (arrow keys, swipe-free buttons, Esc to close). */
export function GalleryView({ items, title }: { items: GalleryItem[]; title: string }) {
  const [index, setIndex] = useState<number | null>(null);
  const close = useCallback(() => setIndex(null), []);
  const step = useCallback((d: number) => setIndex((i) => (i == null ? i : (i + d + items.length) % items.length)), [items.length]);

  useEffect(() => {
    if (index == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [index, close, step]);

  const current = index == null ? null : items[index];

  return (
    <>
      <ul className="columns-2 gap-3 sm:columns-3 lg:columns-4 [&>li]:mb-3">
        {items.map((m, i) => (
          <li key={m.id} className="break-inside-avoid">
            <button
              type="button"
              onClick={() => setIndex(i)}
              className="group relative block w-full overflow-hidden rounded-xl bg-canvas focus-visible:outline-2 focus-visible:outline-navy"
              aria-label={m.caption ?? `${title} — ছবি ${i + 1}`}
            >
              {m.kind === "video" ? (
                <span className="flex aspect-video items-center justify-center bg-navy text-white">
                  <Play className="size-10" />
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL, resized on upload
                <img src={publicUrl("gallery", m.path, 800)!} alt={m.caption ?? ""} loading="lazy" className="w-full transition duration-500 group-hover:scale-[1.03]" />
              )}
              {m.caption && (
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-2 pt-6 text-left text-xs text-white opacity-0 transition group-hover:opacity-100">
                  {m.caption}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>

      {current && (
        <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white" onClick={close}>
          <div className="flex items-center justify-between px-4 py-3 text-sm">
            <span className="tabular-nums text-white/70">{(index ?? 0) + 1} / {items.length}</span>
            <button type="button" onClick={close} className="rounded-full p-2 hover:bg-white/10" aria-label="বন্ধ করুন"><X className="size-6" /></button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4" onClick={(e) => e.stopPropagation()}>
            {current.kind === "video" ? (
              <video key={current.id} src={publicUrl("gallery", current.path)!} controls autoPlay className="max-h-full max-w-full rounded-lg" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL
              <img key={current.id} src={publicUrl("gallery", current.path, 1800)!} alt={current.caption ?? ""} className="max-h-full max-w-full rounded-lg object-contain" />
            )}
            {items.length > 1 && (
              <>
                <button type="button" onClick={() => step(-1)} className="absolute left-2 rounded-full bg-white/10 p-3 hover:bg-white/20 sm:left-6" aria-label="আগের ছবি"><ChevronLeft className="size-6" /></button>
                <button type="button" onClick={() => step(1)} className="absolute right-2 rounded-full bg-white/10 p-3 hover:bg-white/20 sm:right-6" aria-label="পরের ছবি"><ChevronRight className="size-6" /></button>
              </>
            )}
          </div>
          <p className="min-h-12 px-4 py-3 text-center text-sm text-white/80" onClick={(e) => e.stopPropagation()}>{current.caption}</p>
        </div>
      )}
    </>
  );
}
