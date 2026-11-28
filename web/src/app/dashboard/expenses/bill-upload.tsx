"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Paperclip, Trash2 } from "lucide-react";
import { BillCopyButton } from "@/components/bill-copy";
import { createClient } from "@/lib/supabase/client";
import { extOf, shrinkImage } from "@/lib/image-resize";
import { setBillImage } from "./actions";

/** Attach / replace / remove the photo or PDF of a paper bill. */
export function BillUpload({ id, url, title }: { id: string; url: string | null; title: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();

  const upload = (raw: File) =>
    start(async () => {
      const file = await shrinkImage(raw, 2200, 0.88);
      if (file.size > 8 * 1024 * 1024) return setErr("ফাইল ৮ MB-এর বেশি।");
      const path = `${id}/${Date.now()}.${extOf(file)}`;
      const { error } = await createClient().storage.from("bills").upload(path, file, { contentType: file.type });
      if (error) return setErr(`আপলোড হয়নি: ${error.message}`);
      const r = await setBillImage(id, path);
      setErr(r.error);
      router.refresh();
    });

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {url && <BillCopyButton url={url} title={title} label="কপি" className="btn-ghost h-8 px-2 text-xs" />}
      <button type="button" disabled={pending} onClick={() => input.current?.click()} className="btn-ghost h-8 px-2 text-xs" title="বিলের ছবি বা PDF যোগ করুন">
        <Paperclip className="size-3.5" /> {pending ? "…" : url ? "বদলান" : "কপি দিন"}
      </button>
      {url && (
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => { setErr((await setBillImage(id, null)).error); router.refresh(); })}
          className="btn-ghost h-8 px-2 text-xs text-danger"
          aria-label="কপি সরান"
        >
          <Trash2 className="size-3.5" />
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
      {err && <span role="alert" className="w-full text-xs text-danger">{err}</span>}
    </span>
  );
}
