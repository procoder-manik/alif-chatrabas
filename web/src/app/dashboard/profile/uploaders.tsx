"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, FileText, IdCard, Trash2, Upload } from "lucide-react";
import { Avatar } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { extOf, shrinkImage } from "@/lib/image-resize";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { setNid, setPhoto } from "./actions";

const MAX = 5 * 1024 * 1024;

function useUpload(bucket: "avatars" | "nid", memberId: string, demo: boolean, save: (p: string | null) => Promise<{ ok?: boolean; error?: string; message?: string }>) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const upload = (raw: File) =>
    start(async () => {
      if (demo) return setMsg({ ok: false, text: "ডেমোতে আপলোড হয় না।" });
      const file = bucket === "avatars" ? await shrinkImage(raw, 800) : await shrinkImage(raw, 2000, 0.9);
      if (file.size > MAX) return setMsg({ ok: false, text: "ফাইল ৫ MB-এর বেশি — ছোট ছবি দিন।" });
      let path = `${memberId}/${Date.now()}.${extOf(file)}`;
      if (bucket === "avatars") {
        // profile photos on Cloudinary; NID stays private in Supabase
        try {
          path = await uploadToCloudinary(file, "avatar");
        } catch {
          return setMsg({ ok: false, text: "আপলোড হয়নি — ইন্টারনেট দেখে আবার চেষ্টা করুন" });
        }
      } else {
        const { error } = await createClient().storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
        if (error) return setMsg({ ok: false, text: `আপলোড হয়নি: ${error.message}` });
      }
      const r = await save(path);
      setMsg({ ok: !!r.ok, text: r.error ?? r.message ?? "" });
      router.refresh();
    });
  const remove = () =>
    start(async () => {
      const r = await save(null);
      setMsg({ ok: !!r.ok, text: r.error ?? r.message ?? "" });
      router.refresh();
    });
  return { pending, msg, upload, remove };
}

export function PhotoUploader({ memberId, name, src, demo }: { memberId: string; name: string; src: string | null; demo: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const { pending, msg, upload, remove } = useUpload("avatars", memberId, demo, setPhoto);
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div className="relative">
        <Avatar name={name} src={src} size="xl" />
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={pending}
          className="absolute -bottom-1 -right-1 inline-flex size-10 items-center justify-center rounded-full bg-navy text-white shadow-lg ring-4 ring-surface hover:bg-navy/90"
          aria-label="প্রোফাইল ছবি বদলান"
        >
          <Camera className="size-4" />
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) upload(f);
        }}
      />
      <div className="flex gap-2">
        <button type="button" onClick={() => input.current?.click()} disabled={pending} className="btn-outline h-9 px-3 text-sm">
          <Upload className="size-4" /> {pending ? "আপলোড হচ্ছে…" : src ? "ছবি বদলান" : "ছবি দিন"}
        </button>
        {src && (
          <button type="button" onClick={remove} disabled={pending} className="btn-ghost h-9 px-3 text-sm text-danger" aria-label="ছবি সরান">
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-xs ${msg.ok ? "text-emerald-600" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}

export function NidUploader({ memberId, url, isPdf, demo }: { memberId: string; url: string | null; isPdf: boolean; demo: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const { pending, msg, upload, remove } = useUpload("nid", memberId, demo, setNid);
  return (
    <div className="space-y-3">
      {url ? (
        isPdf ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl border border-line bg-canvas p-4 text-sm font-medium text-navy hover:border-navy/30">
            <FileText className="size-6" /> NID কার্ড (PDF) দেখুন
          </a>
        ) : (
          <a href={url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-line bg-canvas">
            {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
            <img src={url} alt="আপনার NID কার্ড" className="max-h-64 w-full object-contain" />
          </a>
        )
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={pending}
          className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line bg-canvas px-4 py-8 text-sm text-muted hover:border-navy/30 hover:text-navy"
        >
          <IdCard className="size-8" />
          <span className="font-medium">{pending ? "আপলোড হচ্ছে…" : "NID কার্ডের ছবি বা PDF দিন"}</span>
          <span className="text-xs">সর্বোচ্চ ৫ MB</span>
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) upload(f);
        }}
      />
      {url && (
        <div className="flex gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={pending} className="btn-outline h-9 px-3 text-sm">
            <Upload className="size-4" /> {pending ? "আপলোড হচ্ছে…" : "নতুন করে দিন"}
          </button>
          <button type="button" onClick={remove} disabled={pending} className="btn-ghost h-9 px-3 text-sm text-danger">
            <Trash2 className="size-4" /> সরান
          </button>
        </div>
      )}
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-xs ${msg.ok ? "text-emerald-600" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}
