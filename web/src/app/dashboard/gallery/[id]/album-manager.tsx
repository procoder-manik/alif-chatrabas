"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Play, Star, Trash2 } from "lucide-react";
import { Modal } from "@/components/modal";
import { createClient } from "@/lib/supabase/client";
import { extOf, shrinkImage } from "@/lib/image-resize";
import { publicUrl } from "@/lib/media";
import type { GalleryItem } from "@/components/gallery-view";
import { addMedia, deleteAlbum, deleteMedia, setCaption, setCover } from "../actions";

const MAX = 15 * 1024 * 1024;

export function Uploader({ albumId, demo }: { albumId: string; demo: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const [drag, setDrag] = useState(false);

  async function upload(list: File[]) {
    if (demo) return setMsg({ ok: false, text: "ডেমোতে আপলোড হয় না।" });
    const files = list.filter((f) => f.type.startsWith("image/") || f.type === "video/mp4");
    if (!files.length) return setMsg({ ok: false, text: "শুধু ছবি বা MP4 ভিডিও দেওয়া যাবে।" });
    setMsg(undefined);
    setProgress({ done: 0, total: files.length });
    const supabase = createClient();
    const ok: { path: string; kind: "image" | "video" }[] = [];
    const failed: string[] = [];
    for (const [i, raw] of files.entries()) {
      const file = await shrinkImage(raw, 2000);
      if (file.size > MAX) {
        failed.push(`${raw.name} (১৫ MB-এর বেশি)`);
      } else {
        const path = `${albumId}/${Date.now()}-${i}.${extOf(file)}`;
        const { error } = await supabase.storage.from("gallery").upload(path, file, { contentType: file.type });
        if (error) failed.push(raw.name);
        else ok.push({ path, kind: file.type === "video/mp4" ? "video" : "image" });
      }
      setProgress({ done: i + 1, total: files.length });
    }
    const r = ok.length ? await addMedia(albumId, ok) : { ok: false, error: undefined };
    setProgress(null);
    setMsg({
      ok: !failed.length && !r.error,
      text: [r.error ?? (ok.length ? `${ok.length}টি ফাইল যোগ হয়েছে` : ""), failed.length ? `আপলোড হয়নি: ${failed.join(", ")}` : ""].filter(Boolean).join(" — "),
    });
    router.refresh();
  }

  return (
    <div>
      <button
        type="button"
        disabled={!!progress}
        onClick={() => input.current?.click()}
        onDragOver={(e) => (e.preventDefault(), setDrag(true))}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          upload([...e.dataTransfer.files]);
        }}
        className={`flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-10 text-sm transition ${drag ? "border-emerald bg-emerald/5 text-emerald-600" : "border-line bg-canvas text-muted hover:border-navy/30 hover:text-navy"}`}
      >
        <ImagePlus className="size-9" />
        {progress ? (
          <span className="w-full max-w-xs">
            <span className="font-semibold text-navy">আপলোড হচ্ছে… {progress.done} / {progress.total}</span>
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line">
              <span className="block h-full rounded-full bg-emerald transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
            </span>
          </span>
        ) : (
          <>
            <span className="font-semibold">ছবি বা ভিডিও বেছে নিন, বা এখানে টেনে আনুন</span>
            <span className="text-xs">একসঙ্গে অনেকগুলো দেওয়া যায় · ছবি নিজে থেকেই ছোট করে নেওয়া হয় · ভিডিও সর্বোচ্চ ১৫ MB</span>
          </>
        )}
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,video/mp4"
        className="sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) upload(files);
        }}
      />
      {msg && <p role={msg.ok ? "status" : "alert"} className={`mt-2 text-sm ${msg.ok ? "text-emerald-600" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}

export function MediaGrid({ albumId, items, cover }: { albumId: string; items: GalleryItem[]; cover: string | null }) {
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState<GalleryItem | null>(null);
  const [err, setErr] = useState<string>();
  const run = (fn: () => Promise<{ error?: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      setErr(r.error);
      if (!r.error) after?.();
    });

  return (
    <>
      {err && <p role="alert" className="mb-3 text-sm text-danger">{err}</p>}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
        {items.map((m) => {
          const isCover = cover === m.path;
          return (
            <li key={m.id} className={`overflow-hidden rounded-xl border bg-surface ${isCover ? "border-emerald ring-2 ring-emerald/30" : "border-line"}`}>
              <div className="relative aspect-square bg-canvas">
                {m.kind === "video" ? (
                  <span className="flex size-full items-center justify-center bg-navy text-white"><Play className="size-8" /></span>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL
                  <img src={publicUrl("gallery", m.path)!} alt={m.caption ?? ""} loading="lazy" className="size-full object-cover" />
                )}
                {isCover && <span className="absolute left-2 top-2 rounded-full bg-emerald px-2 py-0.5 text-xs font-semibold text-white">প্রচ্ছদ</span>}
              </div>
              <div className="space-y-2 p-2.5">
                <input
                  defaultValue={m.caption ?? ""}
                  maxLength={200}
                  placeholder="ক্যাপশন লিখুন…"
                  aria-label="ক্যাপশন"
                  onBlur={(e) => e.target.value !== (m.caption ?? "") && run(() => setCaption(albumId, m.id, e.target.value))}
                  className="field h-8 text-xs"
                />
                <div className="flex justify-between gap-1">
                  {m.kind === "image" && !isCover ? (
                    <button type="button" disabled={pending} onClick={() => run(() => setCover(albumId, m.path))} className="btn-ghost h-7 px-2 text-xs" title="এই ছবিকে প্রচ্ছদ করুন">
                      <Star className="size-3.5" /> প্রচ্ছদ
                    </button>
                  ) : (
                    <span />
                  )}
                  <button type="button" disabled={pending} onClick={() => setConfirm(m)} className="btn-ghost h-7 px-2 text-xs text-danger" aria-label="মুছুন">
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="ছবিটি মুছবেন?" width="max-w-md">
        <p className="text-sm text-slate">ছবিটি স্থায়ীভাবে মুছে যাবে, ফেরত আনা যাবে না।</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => setConfirm(null)} className="btn-outline">ফিরে যান</button>
          <button type="button" disabled={pending} onClick={() => confirm && run(() => deleteMedia(albumId, confirm.id), () => setConfirm(null))} className="btn-primary bg-danger hover:bg-danger/90">
            হ্যাঁ, মুছে দিন
          </button>
        </div>
      </Modal>
    </>
  );
}

export function DeleteAlbum({ albumId, title, count }: { albumId: string; title: string; count: number }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost text-danger"><Trash2 className="size-4" /> অ্যালবাম মুছুন</button>
      <Modal open={open} onClose={() => setOpen(false)} title="পুরো অ্যালবাম মুছবেন?" description={title} width="max-w-md">
        <p className="text-sm text-slate">অ্যালবাম ও এর {count}টি ছবি/ভিডিও স্থায়ীভাবে মুছে যাবে, ফেরত আনা যাবে না। শুধু লুকাতে চাইলে ‘ওয়েবসাইটে সবাই দেখতে পাবে’ বন্ধ করুন।</p>
        {err && <p role="alert" className="mt-3 text-sm text-danger">{err}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => setOpen(false)} className="btn-outline">ফিরে যান</button>
          <button
            type="button"
            disabled={pending}
            onClick={() => start(async () => setErr((await deleteAlbum(albumId))?.error))}
            className="btn-primary bg-danger hover:bg-danger/90"
          >
            হ্যাঁ, সব মুছে দিন
          </button>
        </div>
      </Modal>
    </>
  );
}
