"use client";

import { useState, useTransition } from "react";
import { Gavel, HandCoins, Pencil } from "lucide-react";
import { ActionForm, Submit } from "@/components/forms";
import { Modal } from "@/components/modal";
import { Field } from "@/components/ui";
import { fineLateRent, markRentPaid, recordRent, setRent } from "./actions";

export type RentRowData = {
  memberId: string; name: string; amount: number | null; mode: "advance" | "month_end";
  dueMonth: string; // yyyy-mm of the rent now due
  isPaid: boolean; late: boolean; fined: boolean; paid: number;
};

export function RentActions({ row, today, autoFine }: { row: RentRowData; today: string; autoFine: boolean }) {
  const [take, setTake] = useState(false);
  const [edit, setEdit] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  const left = row.amount ? Math.max(row.amount - row.paid, 0) : 0;
  return (
    <span className="flex flex-wrap items-center justify-end gap-1.5">
      {row.amount ? (
        <button type="button" onClick={() => setTake(true)} className="btn-accent h-8 px-3 text-xs">
          <HandCoins className="size-3.5" /> টাকা নিন
        </button>
      ) : null}
      <button type="button" onClick={() => setEdit(true)} className="btn-ghost h-8 px-2 text-xs" aria-label={`${row.name}-এর ভাড়া বদলান`}>
        <Pencil className="size-3.5" /> ভাড়া
      </button>
      {row.late && !row.fined && !autoFine && (
        <button type="button" disabled={pending} onClick={() => start(async () => setErr((await fineLateRent(row.memberId)).error))} className="btn-ghost h-8 px-2 text-xs text-danger">
          <Gavel className="size-3.5" /> জরিমানা
        </button>
      )}
      {err && <span role="alert" className="w-full text-right text-xs text-danger">{err}</span>}

      <Modal open={take} onClose={() => setTake(false)} title={`${row.name} — ভাড়া জমা`} description="যে মাসের ভাড়া, সেটি বেছে নিন" width="max-w-md">
        <ActionForm action={recordRent} onSuccess={() => setTake(false)} className="space-y-4">
          <input type="hidden" name="member_id" value={row.memberId} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="কোন মাসের ভাড়া">
              <input type="month" name="month" defaultValue={row.dueMonth} className="field" required />
            </Field>
            <Field label="টাকা">
              <input type="number" name="amount" min={1} step="any" defaultValue={left || row.amount || ""} className="field" required />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="নগদ না বাকি">
              <select name="status" defaultValue="paid" className="field">
                <option value="paid">নগদ — টাকা পেয়েছি</option>
                <option value="due">বাকি — পরে দেবেন</option>
              </select>
            </Field>
            <Field label="তারিখ">
              <input type="date" name="paid_on" defaultValue={today} max={today} className="field" required />
            </Field>
          </div>
          <Field label="নোট (ঐচ্ছিক)">
            <input name="note" maxLength={200} className="field" placeholder="যেমন: বিকাশে" />
          </Field>
          <Submit>জমা নিন</Submit>
        </ActionForm>
      </Modal>

      <Modal open={edit} onClose={() => setEdit(false)} title={`${row.name} — মাসিক ভাড়া`} width="max-w-md">
        <ActionForm action={setRent} onSuccess={() => setEdit(false)} keep className="space-y-4">
          <input type="hidden" name="member_id" value={row.memberId} />
          <Field label="মাসিক ভাড়া (টাকা)" hint="খালি রাখলে এই সদস্যের ভাড়ার হিসাব রাখা হবে না">
            <input type="number" name="amount" min={0} step="any" defaultValue={row.amount ?? ""} className="field" />
          </Field>
          <Field label="কীভাবে দেন">
            <select name="mode" defaultValue={row.mode} className="field">
              <option value="advance">অগ্রিম — চলতি মাসের ভাড়া মাসের শুরুতে</option>
              <option value="month_end">মাস শেষে — আগের মাসের ভাড়া পরের মাসে</option>
            </select>
          </Field>
          <Submit>সংরক্ষণ করুন</Submit>
        </ActionForm>
      </Modal>
    </span>
  );
}

/** "পরিশোধিত করুন" for a বাকি entry: pick the date the cash came in. */
export function MarkPaid({ id, today, label }: { id: string; today: string; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-accent h-8 px-3 text-xs"><HandCoins className="size-3.5" /> পরিশোধিত করুন</button>
      <Modal open={open} onClose={() => setOpen(false)} title="বাকি ভাড়া পরিশোধ" description={label} width="max-w-sm">
        <ActionForm action={markRentPaid} onSuccess={() => setOpen(false)} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <Field label="কবে টাকা পেলেন">
            <input type="date" name="paid_on" defaultValue={today} max={today} className="field" required />
          </Field>
          <Submit>পরিশোধিত</Submit>
        </ActionForm>
      </Modal>
    </>
  );
}
