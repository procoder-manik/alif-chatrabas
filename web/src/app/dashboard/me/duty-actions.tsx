"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardList } from "lucide-react";
import { Modal } from "@/components/modal";
import { ActionForm, Submit } from "@/components/forms";
import { completeMyMarket } from "../market/actions";
import { reportCleaned } from "../cleaning/actions";

/** "Done" buttons on the member's own market and toilet duties. */
export function MyMarketActions({ id, label }: { id: string; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="mt-1.5 flex flex-wrap justify-end gap-1.5">
      <Link href={`/dashboard/market/${id}`} className="btn-outline h-8 px-3 text-xs">
        <ClipboardList className="size-3.5" /> আইটেম লিখুন
      </Link>
      <button type="button" onClick={() => setOpen(true)} className="btn-accent h-8 px-3 text-xs">
        <CheckCircle2 className="size-3.5" /> শুধু মোট টাকা
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="বাজার সম্পন্ন করুন" description={`${label} — আইটেম না লিখে শুধু মোট খরচ দিন; ম্যানেজার অনুমোদন দিলে হিসাবে যোগ হবে`} width="max-w-sm">
        <ActionForm action={completeMyMarket} onSuccess={() => setOpen(false)} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <label className="block text-sm font-medium text-slate">মোট বাজার খরচ (৳)
            <input type="number" name="amount" min={1} step="0.01" required autoFocus className="field mt-1.5" />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-outline">ফিরে যান</button>
            <Submit>সম্পন্ন করুন</Submit>
          </div>
        </ActionForm>
      </Modal>
    </span>
  );
}

export function MyCleaningActions({ id, label, toiletId, toilets, today, minDate }: {
  id: string; label: string; toiletId: number; toilets: { id: number; label: string }[]; today: string; minDate: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <span className="mt-1.5 flex justify-end">
      <button type="button" onClick={() => setOpen(true)} className="btn-accent h-8 px-3 text-xs">
        <CheckCircle2 className="size-3.5" /> সম্পন্ন করেছি
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="টয়লেট পরিষ্কার সম্পন্ন" description={`${label} — কবে আর কোন টয়লেট পরিষ্কার করেছেন; ম্যানেজার অনুমোদন দেবেন`} width="max-w-sm">
        <ActionForm action={reportCleaned} onSuccess={() => setOpen(false)} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <label className="block text-sm font-medium text-slate">যেদিন পরিষ্কার করেছেন
            <input type="date" name="done_on" defaultValue={today} min={minDate} max={today} required className="field mt-1.5" />
          </label>
          <label className="block text-sm font-medium text-slate">টয়লেট নম্বর
            <select name="toilet_id" defaultValue={toiletId} className="field mt-1.5">
              {toilets.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-outline">ফিরে যান</button>
            <Submit>সম্পন্ন করুন</Submit>
          </div>
        </ActionForm>
      </Modal>
    </span>
  );
}
