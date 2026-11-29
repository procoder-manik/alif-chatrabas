"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Modal } from "@/components/modal";
import { ActionForm, Submit } from "@/components/forms";
import { saveRicePots } from "./actions";

export type RicePerson = { memberId: string; name: string; lunch: number; night: number };

/** Only the pots per meal are set here; deposits and last month's rice are written on the deposits page. */
export function RicePersonButton({ person }: { person: RicePerson }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost h-8 px-2 text-muted hover:text-navy" aria-label={`${person.name}-এর পট বদলান`} title="প্রতি বেলার পট বদলান">
        <Pencil className="size-4" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`${person.name} — প্রতি বেলায় কত পট`} description="মিল লেখা হলেই এই হিসাবে চাল নিজে থেকে গোনা হবে।" width="max-w-md">
        <ActionForm action={saveRicePots} keep onSuccess={() => setOpen(false)} className="space-y-5">
          <input type="hidden" name="member_id" value={person.memberId} />
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-medium text-slate">দুপুরে (পট)
              <input type="number" name="lunch" min={0} max={5} step="0.5" defaultValue={person.lunch} required className="field mt-1.5" />
            </label>
            <label className="text-sm font-medium text-slate">রাতে ও সকালে (পট)
              <input type="number" name="night" min={0} max={5} step="0.5" defaultValue={person.night} required className="field mt-1.5" />
            </label>
          </div>
          <p className="text-xs text-muted">আগের মাসের চাল ও চাল জমা বদলাতে ‘জমা’ পাতায় যান।</p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-outline">ফিরে যান</button>
            <Submit>সংরক্ষণ করুন</Submit>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
