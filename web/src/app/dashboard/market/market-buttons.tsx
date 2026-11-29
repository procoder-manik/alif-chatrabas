"use client";

import { useState, useTransition } from "react";
import { BadgeCheck, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { Modal } from "@/components/modal";
import { ActionForm, Submit, type ActionResult } from "@/components/forms";
import { approveMarketDay, purgeMarketDay, rejectMarketDay, restoreMarketDay, trashMarketDay, unapproveMarketDay, updateMarketDay } from "./actions";

function useAction() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string>();
  const run = (fn: () => Promise<ActionResult>) => start(async () => setMsg((await fn()).error));
  return { pending, msg, run };
}

export function ApproveButton({ dayId }: { dayId: string }) {
  const { pending, msg, run } = useAction();
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={pending} onClick={() => run(() => approveMarketDay(dayId))} className="btn-accent h-8 px-3 text-xs">
        <BadgeCheck className="size-3.5" /> {pending ? "অনুমোদন হচ্ছে…" : "অনুমোদন"}
      </button>
      <button type="button" disabled={pending} onClick={() => run(() => rejectMarketDay(dayId))} className="btn-ghost h-8 px-2 text-xs text-danger" title="বাজারকারীর কাছে ফেরত পাঠান">
        ফেরত
      </button>
      {msg && <span role="alert" className="text-xs text-danger">{msg}</span>}
    </span>
  );
}

export function UnapproveButton({ dayId }: { dayId: string }) {
  const { pending, msg, run } = useAction();
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={pending} onClick={() => run(() => unapproveMarketDay(dayId))} className="btn-ghost h-8 px-2 text-xs text-amber-700" title="ঠিক করার জন্য অনুমোদন তুলে নিন">
        <RotateCcw className="size-3.5" /> {pending ? "তোলা হচ্ছে…" : "অনুমোদন তুলুন"}
      </button>
      {msg && <span role="alert" className="text-xs text-danger">{msg}</span>}
    </span>
  );
}

export function TrashButton({ id }: { id: string }) {
  const { pending, msg, run } = useAction();
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={pending} onClick={() => run(() => trashMarketDay(id))} className="btn-ghost h-8 px-2 text-muted hover:text-danger" aria-label="ট্র্যাশে সরান" title="ট্র্যাশে সরান">
        <Trash2 className="size-4" />
      </button>
      {msg && <span role="alert" className="text-xs text-danger">{msg}</span>}
    </span>
  );
}

export function TrashActions({ id }: { id: string }) {
  const { pending, msg, run } = useAction();
  const [confirm, setConfirm] = useState(false);
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-2">
      <button type="button" disabled={pending} onClick={() => run(() => restoreMarketDay(id))} className="btn-outline h-8 px-3 text-xs">
        <RotateCcw className="size-3.5" /> ফেরত আনুন
      </button>
      {confirm ? (
        <>
          <button type="button" disabled={pending} onClick={() => run(() => purgeMarketDay(id))} className="btn-primary h-8 bg-danger px-3 text-xs hover:bg-danger/90">
            হ্যাঁ, স্থায়ীভাবে মুছুন
          </button>
          <button type="button" onClick={() => setConfirm(false)} className="btn-ghost h-8 px-2 text-xs">না</button>
        </>
      ) : (
        <button type="button" onClick={() => setConfirm(true)} className="btn-ghost h-8 px-2 text-xs text-danger">
          <Trash2 className="size-3.5" /> স্থায়ীভাবে মুছুন
        </button>
      )}
      {msg && <span role="alert" className="w-full text-right text-xs text-danger">{msg}</span>}
    </span>
  );
}

export type EditableDay = {
  id: string; date: string; lunchMeals: number | null; nightMeals: number | null; advance: number | null; note: string | null;
  shopperIds: string[];
  /** total cost of the market (typed directly or from the item list) */
  actual: number | null;
};

/** Edit a market day in a centered modal: date, meals, money given, shoppers. */
export function EditDayButton({ day, members, min, max }: { day: EditableDay; members: { id: string; name: string }[]; min: string; max: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost h-8 px-2 text-muted hover:text-navy" aria-label="বদলান" title="বদলান">
        <Pencil className="size-4" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="বাজারের তথ্য বদলান" description="তারিখ, মিল, টাকা ও বাজারকারী" width="max-w-xl">
        <ActionForm action={updateMarketDay} keep onSuccess={() => setOpen(false)} className="grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="id" value={day.id} />
          <label className="text-sm font-medium text-slate sm:col-span-2">তারিখ
            <input type="date" name="market_date" defaultValue={day.date} min={min} max={max} required className="field mt-1.5" />
          </label>
          <label className="text-sm font-medium text-slate">দুপুরের মিল (বেটি সহ)
            <input type="number" name="lunch_meals" min={0} step="0.5" defaultValue={day.lunchMeals ?? ""} className="field mt-1.5" />
          </label>
          <label className="text-sm font-medium text-slate">রাতের মিল (বেটি সহ)
            <input type="number" name="night_meals" min={0} step="0.5" defaultValue={day.nightMeals ?? ""} className="field mt-1.5" />
          </label>
          <label className="text-sm font-medium text-slate">বাজারের জন্য দেওয়া টাকা (৳)
            <input type="number" name="advance_amount" min={0} step="1" defaultValue={day.advance ?? ""} className="field mt-1.5" />
          </label>
          <label className="text-sm font-medium text-slate">মোট বাজার খরচ (৳)
            <input type="number" name="actual_amount" min={0} step="0.01" defaultValue={day.actual ?? ""} className="field mt-1.5" placeholder="আইটেম ছাড়াই মোট টাকা" />
          </label>
          <p className="-mt-2 text-xs text-muted sm:col-span-2">
            বাজারকারী আইটেমের তালিকা না দিলে এখানে শুধু মোট টাকা লিখলেই চলবে — বাজারটি ‘সম্পন্ন’ হয়ে যাবে। পরে কেউ আইটেম লিখলে মোট টাকা তালিকা থেকে নেওয়া হবে।
          </p>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium text-slate">বাজারকারী</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {members.map((m) => (
                <label key={m.id} className="cursor-pointer">
                  <input type="checkbox" name="shoppers" value={m.id} defaultChecked={day.shopperIds.includes(m.id)} className="peer sr-only" />
                  <span className="chip h-8 px-2.5 text-xs peer-checked:border-navy peer-checked:bg-navy peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-emerald">{m.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="text-sm font-medium text-slate sm:col-span-2">মন্তব্য
            <input name="note" defaultValue={day.note ?? ""} className="field mt-1.5" />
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
