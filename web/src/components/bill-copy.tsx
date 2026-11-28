"use client";

import { useState } from "react";
import { FileText, ReceiptText } from "lucide-react";
import { Modal } from "@/components/modal";

/** "See the bill" button: opens the uploaded paper bill (image or PDF) in a centered popup. */
export function BillCopyButton({ url, title, className = "", label = "বিলের কপি দেখুন" }: { url: string | null; title: string; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  if (!url) return null;
  const pdf = url.toLowerCase().endsWith(".pdf");
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className || "btn-outline h-9"}>
        <ReceiptText className="size-4" /> {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={title} width="max-w-3xl">
        {pdf ? (
          <div className="space-y-3">
            <iframe src={url} title={title} className="h-[70vh] w-full rounded-xl border border-line" />
            <a href={url} target="_blank" rel="noopener noreferrer" className="btn-outline"><FileText className="size-4" /> নতুন ট্যাবে খুলুন</a>
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL
          <img src={url} alt={title} className="max-h-[75vh] w-full rounded-xl object-contain" />
        )}
      </Modal>
    </>
  );
}
