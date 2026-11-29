"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Modal } from "@/components/modal";
import { ActionForm, Submit } from "@/components/forms";
import { saveRicePots } from "./actions";

export type RicePerson = {
  memberId: string; name: string; lunch: number; night: number; periodId: string;
  /** this month's rice used typed by hand, or null = from meals */
  used: number | null;
  meals: number; lunchDays: number; nightDays: number;
  opening: number; deposit: number;
};

const q = (n: number) => (Math.round(n * 100) / 100).toString();
const signed = (n: number) => (n < 0 ? `−${q(-n)}` : q(n));

/** Pots per meal and this month's rice used; last month's rice and deposits are only shown (they come from the deposits page). */
export function RicePersonButton({ person }: { person: RicePerson }) {
  const [open, setOpen] = useState(false);
  const [lunch, setLunch] = useState(String(person.lunch));
  const [night, setNight] = useState(String(person.night));
  const [used, setUsed] = useState(person.used == null ? "" : String(person.used));
  const estimate = person.lunchDays * (Number(lunch) || 0) + person.nightDays * (Number(night) || 0);
  const spent = used === "" ? estimate : Number(used) || 0;
  const balance = person.opening + person.deposit - spent;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-outline h-8 gap-1 px-2.5 text-xs" aria-label={`${person.name}-এর চাল খরচ লিখুন`}>
        <Pencil className="size-3.5" /> খরচ
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`${person.name} — চালের হিসাব`} description="প্রতি বেলার পট আর এ মাসের চাল খরচ লিখুন।" width="max-w-md">
        <ActionForm action={saveRicePots} keep onSuccess={() => setOpen(false)} className="space-y-5">
          <input type="hidden" name="member_id" value={person.memberId} />
          <input type="hidden" name="period_id" value={person.periodId} />

          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-medium text-slate">দুপুরে প্রতি বেলা (পট)
              <input type="number" name="lunch" min={0} max={5} step="0.5" value={lunch} onChange={(e) => setLunch(e.target.value)} required className="field mt-1.5" />
            </label>
            <label className="text-sm font-medium text-slate">রাতে ও সকালে প্রতি বেলা (পট)
              <input type="number" name="night" min={0} max={5} step="0.5" value={night} onChange={(e) => setNight(e.target.value)} required className="field mt-1.5" />
            </label>
          </div>

          <div className="rounded-xl bg-surface p-3 text-sm">
            <div className="flex justify-between"><span className="text-muted">এ মাসে মোট মিল</span><b>{q(person.meals)}</b></div>
            <div className="mt-1 flex justify-between"><span className="text-muted">দুপুরে খেয়েছেন / রাতে খেয়েছেন</span><span>{person.lunchDays} দিন / {person.nightDays} দিন</span></div>
            <div className="mt-1 flex justify-between"><span className="text-muted">আনুমানিক চাল খরচ</span><b className="text-navy">{q(estimate)} পট</b></div>
            <p className="mt-1 text-xs text-muted">{person.lunchDays} × {lunch || 0} + {person.nightDays} × {night || 0}</p>
          </div>

          <label className="block text-sm font-medium text-slate">এ মাসে চাল খরচ (পট)
            <div className="mt-1.5 flex gap-2">
              <input type="number" name="used" min={0} max={1000} step="0.5" value={used} onChange={(e) => setUsed(e.target.value)} placeholder={`আনুমানিক ${q(estimate)}`} className="field" />
              <button type="button" onClick={() => setUsed(q(estimate))} className="btn-outline shrink-0 text-xs">আনুমানিক বসান</button>
            </div>
            <span className="mt-1 block text-xs text-muted">খালি রাখলে আনুমানিক হিসাবটাই খরচ ধরা হবে। কেউ বেশি খেলে এখানে বাড়িয়ে লিখুন।</span>
          </label>

          <div className="rounded-xl border border-line p-3 text-sm">
            <div className="flex justify-between"><span className="text-muted">আগের মাসের চাল</span><span>{signed(person.opening)} পট</span></div>
            <div className="mt-1 flex justify-between"><span className="text-muted">এ মাসে জমা</span><span className="text-emerald-600">{q(person.deposit)} পট</span></div>
            <div className="mt-1 flex justify-between"><span className="text-muted">খরচ</span><span>{q(spent)} পট</span></div>
            <div className={`mt-2 flex justify-between border-t border-line pt-2 font-bold ${balance < 0 ? "text-danger" : "text-emerald-600"}`}>
              <span>{balance < 0 ? "বাকি (জমা দিতে হবে)" : "জমা আছে"}</span><span>{q(Math.abs(balance))} পট</span>
            </div>
            <p className="mt-2 text-xs text-muted">আগের চাল আর জমা ‘জমা’ পাতা থেকে আসে, এখানে বদলানো যায় না।</p>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-outline">ফিরে যান</button>
            <Submit>সংরক্ষণ করুন</Submit>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
