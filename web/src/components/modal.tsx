"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/**
 * Centered modal on the browser's top layer (native <dialog>): never clipped by tables or
 * scroll containers, closes on Esc / backdrop click, keeps focus inside while open.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  width = "max-w-lg",
  tone,
  media,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  width?: string;
  /** textured header, e.g. "tex tex-blue" (white text) */
  tone?: string;
  /** picture shown in the header, next to the title */
  media?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="modal-title"
      className={`m-auto w-[calc(100%-2rem)] ${width} rounded-2xl border border-line bg-surface p-0 text-left text-text shadow-2xl backdrop:bg-navy-900/50 backdrop:backdrop-blur-[2px] open:animate-[modal-in_0.16s_ease-out]`}
    >
      {open && (
        <div className="flex max-h-[85dvh] flex-col">
          <div className={`flex items-start justify-between gap-4 px-6 ${tone ? `${tone} py-6` : "border-b border-line py-4"}`}>
            <div className="flex min-w-0 items-center gap-4">
              {media}
              <div className="min-w-0">
                <h2 id="modal-title" className={`display font-bold ${tone ? "text-2xl text-white" : "text-lg text-navy"}`}>{title}</h2>
                {description && <p className={`mt-0.5 text-sm ${tone ? "font-medium text-white/85" : "text-muted"}`}>{description}</p>}
              </div>
            </div>
            <button type="button" onClick={onClose} className={`-mr-2 flex h-8 shrink-0 items-center rounded-lg px-2 ${tone ? "text-white/85 hover:bg-white/15" : "btn-ghost"}`} aria-label="বন্ধ করুন">
              <X className="size-5" />
            </button>
          </div>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}
