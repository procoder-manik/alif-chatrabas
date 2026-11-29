"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Modal } from "@/components/modal";
import { ActionForm, Submit } from "@/components/forms";
import { updateDeposit } from "./actions";

export type EditableDeposit = {
  id: string; memberId: string; date: string; amount: number; rice: number; method: string; txnRef: string | null; note: string | null;
};

const METHODS: [string, string][] = [["cash", "ক্যাশ"], ["bkash", "বিকাশ"], ["nagad", "নগদ"], ["rocket", "রকেট"], ["bank", "ব্যাংক"], ["other", "অন্যান্য"]];

export function EditDepositButton({ row, members, min, max }: { row: EditableDeposit; members: { id: string; name: string }[]; min: string; max: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost h-8 px-2 text-muted hover:text-navy" aria-label="জমা বদলান" title="বদলান">
        <Pencil className="size-4" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="জমা বদলান" description="ভুল হয়ে থাকলে ঠিক করে সংরক্ষণ করুন — কে কী বদলেছেন তা কার্যক্রম লগে থাকে" width="max-w-xl">
        <ActionForm action={updateDeposit} keep onSuccess={() => setOpen(false)} className="grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="id" value={row.id} />
          <label className="text-sm font-medium text-slate">সদস্য
            <select name="member_id" defaultValue={row.memberId} className="field mt-1.5">
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate">তারিখ
            <input type="date" name="deposited_on" defaultValue={row.date} min={min} max={max} required className="field mt-1.5" />
          </label>
          <label className="text-sm font-medium text-slate">টাকা (৳)
            <input type="number" name="amount" min={0} step="1" defaultValue={row.amount} className="field mt-1.5" />
          </label>
          <label className="text-sm font-medium text-slate">চাল (পট)
            <input type="number" name="rice_pots" min={0} step="0.5" defaultValue={row.rice} className="field mt-1.5" />
          </label>
          <label className="text-sm font-medium text-slate">মাধ্যম
            <select name="method" defaultValue={row.method} className="field mt-1.5">
              {METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate">লেনদেন নম্বর (ঐচ্ছিক)
            <input name="txn_ref" defaultValue={row.txnRef ?? ""} className="field mt-1.5" />
          </label>
          <label className="text-sm font-medium text-slate sm:col-span-2">মন্তব্য
            <input name="note" defaultValue={row.note ?? ""} className="field mt-1.5" />
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-outline">ফিরে যান</button>
            <Submit>সংরক্ষণ করুন</Submit>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
