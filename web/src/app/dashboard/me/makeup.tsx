"use client";

import { useState } from "react";
import { CalendarClock, Check, X } from "lucide-react";
import { Modal } from "@/components/modal";
import { ActionForm, Submit } from "@/components/forms";
import { ActionButton } from "@/components/action-button";
import { decideMakeup, requestMakeup } from "./makeup-actions";

const bnDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("bn-BD", { timeZone: "UTC", day: "numeric", month: "long", weekday: "short" });

/**
 * Ask to hand a turn to someone else and/or do it oneself on another date. Works for a missed turn
 * (approval withdraws its fine) and for a coming one.
 */
export function MakeupButton({
  kind, dutyId, label, today, members, upcoming = false, suggest = [], buttonLabel,
}: {
  kind: "cleaning" | "market"; dutyId: string; label: string; today: string; members: { id: string; name: string }[];
  upcoming?: boolean; suggest?: string[]; buttonLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-outline h-8 px-3 text-xs">
        <CalendarClock className="size-3.5" /> {buttonLabel ?? (upcoming ? "বদলি / তারিখ বদল" : "আবেদন করুন")}
      </button>
      {open && (
        <Modal
          open
          onClose={() => setOpen(false)}
          title={upcoming ? "বদলি বা তারিখ বদলের আবেদন" : "মিস হওয়া দায়িত্বের আবেদন"}
          description={
            upcoming
              ? `${label} — সেদিন না পারলে কে আপনার জায়গায় করবেন, আর চাইলে আপনি কবে করবেন জানান।`
              : `${label} — সেদিন কে আপনার হয়ে করেছেন বা করবেন, আর চাইলে আপনি কবে করবেন জানান। অনুমোদন পেলে জরিমানা মাফ হবে।`
          }
          width="max-w-md"
        >
          <ActionForm action={requestMakeup} onSuccess={() => setOpen(false)} className="space-y-4">
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="duty_id" value={dutyId} />
            <label className="block text-sm font-medium text-slate">
              {upcoming ? "সেদিন আপনার জায়গায় কে করবেন" : "সেদিন আপনার হয়ে কে করেছেন / করবেন"}
              <select name="replacement" defaultValue="" className="field mt-1.5">
                <option value="">— কেউ না —</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
            <div className="text-sm font-medium text-slate">
              আপনি নিজে কোন তারিখে করবেন (ঐচ্ছিক)
              {suggest.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {suggest.map((d, i) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDate(d)}
                      className={`chip h-8 text-xs ${date === d ? "border-emerald-600 bg-emerald-50 text-emerald-700" : ""}`}
                    >
                      {i === 0 ? "পরের পালা" : i === 1 ? "তার পরেরটা" : ""} {bnDate(d)}
                    </button>
                  ))}
                </div>
              )}
              <input type="date" name="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} className="field mt-1.5" />
            </div>
            <label className="block text-sm font-medium text-slate">কারণ (ঐচ্ছিক)
              <input name="note" maxLength={200} className="field mt-1.5" placeholder="যেমন: বাড়িতে ছিলাম" />
            </label>
            <p className="text-xs text-muted">বদলি অথবা নিজের তারিখ — অন্তত একটি দিন। ম্যানেজার অনুমোদন দিলে দায়িত্ব সেভাবে বদলে যাবে।</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="btn-outline">ফিরে যান</button>
              <Submit pendingText="পাঠানো হচ্ছে…">আবেদন পাঠান</Submit>
            </div>
          </ActionForm>
        </Modal>
      )}
    </>
  );
}

export function MakeupDecision({ id }: { id: string }) {
  return (
    <span className="flex flex-wrap justify-end gap-1.5">
      <ActionButton run={() => decideMakeup(id, true)} className="btn-primary h-8 px-3 text-xs"><Check className="size-3.5" /> অনুমোদন</ActionButton>
      <ActionButton run={() => decideMakeup(id, false)} confirm="আবেদনটি বাতিল হবে; দায়িত্ব আগের মতোই থাকবে।" confirmLabel="হ্যাঁ, বাতিল" className="btn-ghost h-8 px-2 text-xs text-danger"><X className="size-3.5" /> বাতিল</ActionButton>
    </span>
  );
}
