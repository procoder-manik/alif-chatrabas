"use client";

import { useState } from "react";
import { CalendarClock, Check, X } from "lucide-react";
import { Modal } from "@/components/modal";
import { ActionForm, Submit } from "@/components/forms";
import { ActionButton } from "@/components/action-button";
import { decideMakeup, requestMakeup } from "./makeup-actions";

export function MakeupButton({ kind, dutyId, label, today, members, upcoming = false }: { kind: "cleaning" | "market"; dutyId: string; label: string; today: string; members: { id: string; name: string }[]; upcoming?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-outline h-8 px-3 text-xs">
        <CalendarClock className="size-3.5" /> {upcoming ? "তারিখ বদলের আবেদন" : "নতুন তারিখে করব"}
      </button>
      {open && (
        <Modal open onClose={() => setOpen(false)} title={upcoming ? "তারিখ বদলের আবেদন" : "নতুন তারিখের আবেদন"} description={upcoming ? `${label} — সেদিন না পারলে কে আপনার জায়গায় করবেন আর আপনি কবে করবেন জানান।` : `${label} — মিস হয়েছে। সেদিন কে করেছেন আর আপনি কবে করবেন জানান; অনুমোদন পেলে জরিমানা হবে না।`} width="max-w-md">
          <ActionForm action={requestMakeup} onSuccess={() => setOpen(false)} className="space-y-4">
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="duty_id" value={dutyId} />
            <label className="block text-sm font-medium text-slate">আপনি কোন তারিখে করবেন
              <input type="date" name="date" required min={today} className="field mt-1.5" />
            </label>
            <label className="block text-sm font-medium text-slate">{upcoming ? "সেদিন আপনার জায়গায় কে করবেন" : "সেদিন আপনার জায়গায় কে করেছেন"} (ঐচ্ছিক)
              <select name="replacement" defaultValue="" className="field mt-1.5">
                <option value="">— কেউ না / জানি না —</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate">{upcoming ? "কারণ" : "কেন মিস হয়েছে"} (ঐচ্ছিক)
              <input name="note" maxLength={200} className="field mt-1.5" placeholder="যেমন: বাড়িতে ছিলাম" />
            </label>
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
      <ActionButton run={() => decideMakeup(id, false)} confirm="আবেদনটি বাতিল হবে; দায়িত্ব মিস হিসেবেই থাকবে।" confirmLabel="হ্যাঁ, বাতিল" className="btn-ghost h-8 px-2 text-xs text-danger"><X className="size-3.5" /> বাতিল</ActionButton>
    </span>
  );
}
