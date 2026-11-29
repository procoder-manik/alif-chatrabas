"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Modal } from "@/components/modal";
import { ActionForm, Submit } from "@/components/forms";
import { saveMealTotals } from "./actions";

export type MealTotal = { memberId: string; name: string; own: number; guest: number; ownAdj: number; guestAdj: number; billable: number };

const f = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ""));

/** Every member's meals so far this month — own and guest apart — with a hand fix for days left out of the sheet. */
export function MealTotals({ rows, periodId, days, editable }: { rows: MealTotal[]; periodId: string; days: number; editable: boolean }) {
  const [edit, setEdit] = useState<MealTotal | null>(null);
  return (
    <>
      <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {rows.map((r) => (
          <li key={r.memberId} className="rounded-card border border-rule bg-sheet p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-ink">{r.name}</p>
              {editable && (
                <button type="button" onClick={() => setEdit(r)} className="btn-ghost -mr-2 -mt-1 h-8 px-2 text-muted hover:text-ink" aria-label={`${r.name}-এর মোট মিল বদলান`} title="মোট মিল বদলান">
                  <Pencil className="size-4" />
                </button>
              )}
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-ink/5 px-3 py-2">
                <dt className="text-xs text-muted">নিজের মিল</dt>
                <dd className="display text-2xl font-bold tabular-nums text-ink">{f(r.own)}</dd>
              </div>
              <div className="rounded-lg bg-margin/10 px-3 py-2">
                <dt className="text-xs text-muted">গেস্ট মিল</dt>
                <dd className="display text-2xl font-bold tabular-nums text-ink">{f(r.guest)}</dd>
              </div>
            </dl>
            {(r.ownAdj !== 0 || r.guestAdj !== 0) && (
              <p className="mt-2 text-xs text-amber-800">
                হাতে বসানো: {r.ownAdj !== 0 && `মিল ${r.ownAdj > 0 ? "+" : ""}${f(r.ownAdj)}`}{r.ownAdj !== 0 && r.guestAdj !== 0 && ", "}{r.guestAdj !== 0 && `গেস্ট ${r.guestAdj > 0 ? "+" : ""}${f(r.guestAdj)}`}
              </p>
            )}
            {r.billable > r.own && <p className="mt-1 text-xs font-medium text-credit">হিসাবে ধরা হচ্ছে {f(r.billable)} মিল (ন্যূনতম)</p>}
          </li>
        ))}
      </ul>
      {edit && (
        <Modal open onClose={() => setEdit(null)} title={`${edit.name} — এ মাসের মোট মিল`} description="খাতায় কোনো দিন বসানো বাদ পড়লে এখানে সঠিক মোট লিখুন। পরের দিনগুলোর মিল খাতা থেকে নিজে থেকে যোগ হতে থাকবে।" width="max-w-md">
          <ActionForm action={saveMealTotals} keep onSuccess={() => setEdit(null)} className="space-y-4">
            <input type="hidden" name="period_id" value={periodId} />
            <input type="hidden" name="member_id" value={edit.memberId} />
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-medium text-slate">নিজের মিল (মোট)
                <input type="number" name="own" min={0} max={days} step="0.5" defaultValue={edit.own} required className="field mt-1.5" />
                <span className="mt-1 block text-xs text-muted">খাতা থেকে: {f(edit.own - edit.ownAdj)}</span>
              </label>
              <label className="text-sm font-medium text-slate">গেস্ট মিল (মোট)
                <input type="number" name="guest" min={0} max={500} step="0.5" defaultValue={edit.guest} required className="field mt-1.5" />
                <span className="mt-1 block text-xs text-muted">খাতা থেকে: {f(edit.guest - edit.guestAdj)}</span>
              </label>
            </div>
            <p className="text-xs text-muted">প্রতি গেস্ট প্রতি বেলায় ½ মিল। মোট মিল ও মিল রেট নিজে থেকে নতুন করে হিসাব হবে।</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEdit(null)} className="btn-outline">ফিরে যান</button>
              <Submit>সংরক্ষণ করুন</Submit>
            </div>
          </ActionForm>
        </Modal>
      )}
    </>
  );
}
