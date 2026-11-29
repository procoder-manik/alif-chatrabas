"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Modal } from "@/components/modal";
import { ActionForm, Submit } from "@/components/forms";
import { saveRicePerson } from "./actions";

export type RicePerson = {
  memberId: string; name: string; lunch: number; night: number;
  opening: number | null; deposit: number | null; used: number | null; note: string | null;
  /** what the system counts on its own (shown as a hint) */
  auto: { opening: number; deposit: number; used: number };
};

const q = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, ""));

export function RicePersonButton({ person, periodId }: { person: RicePerson; periodId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost h-8 px-2 text-muted hover:text-navy" aria-label={`${person.name}-এর চাল বদলান`} title="বদলান">
        <Pencil className="size-4" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`${person.name} — চাল`} description="প্রতি বেলায় কত পট খান, আর দরকার হলে এ মাসের মোট হিসাব হাতে বসান" width="max-w-xl">
        <ActionForm action={saveRicePerson} keep onSuccess={() => setOpen(false)} className="space-y-5">
          <input type="hidden" name="period_id" value={periodId} />
          <input type="hidden" name="member_id" value={person.memberId} />

          <fieldset className="rounded-2xl bg-canvas p-4">
            <legend className="px-1 text-sm font-bold text-navy">প্রতি বেলায় কত পট</legend>
            <p className="mb-3 text-xs text-muted">মিল লেখা হলেই এই হিসাবে চাল নিজে থেকে গোনা হবে।</p>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-medium text-slate">দুপুরে (পট)
                <input type="number" name="lunch" min={0} max={5} step="0.5" defaultValue={person.lunch} required className="field mt-1.5" />
              </label>
              <label className="text-sm font-medium text-slate">রাতে ও সকালে (পট)
                <input type="number" name="night" min={0} max={5} step="0.5" defaultValue={person.night} required className="field mt-1.5" />
              </label>
            </div>
          </fieldset>

          <fieldset className="rounded-2xl bg-canvas p-4">
            <legend className="px-1 text-sm font-bold text-navy">এ মাসের মোট (হাতে বসানো)</legend>
            <p className="mb-3 text-xs text-muted">খালি রাখলে নিজে থেকে হিসাব হবে। লিখলে সেটাই ধরা হবে।</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-sm font-medium text-slate">আগের জের
                <input type="number" name="opening" step="0.5" defaultValue={person.opening ?? ""} placeholder={`নিজে থেকে: ${q(person.auto.opening)}`} className="field mt-1.5" />
              </label>
              <label className="text-sm font-medium text-slate">জমা
                <input type="number" name="deposit" min={0} step="0.5" defaultValue={person.deposit ?? ""} placeholder={`নিজে থেকে: ${q(person.auto.deposit)}`} className="field mt-1.5" />
              </label>
              <label className="text-sm font-medium text-slate">খরচ
                <input type="number" name="used" min={0} step="0.5" defaultValue={person.used ?? ""} placeholder={`নিজে থেকে: ${q(person.auto.used)}`} className="field mt-1.5" />
              </label>
            </div>
            <label className="mt-3 block text-sm font-medium text-slate">কারণ (ঐচ্ছিক)
              <input name="note" defaultValue={person.note ?? ""} maxLength={200} className="field mt-1.5" placeholder="যেমন: খাতা মিলিয়ে ঠিক করা" />
            </label>
          </fieldset>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-outline">ফিরে যান</button>
            <Submit>সংরক্ষণ করুন</Submit>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
