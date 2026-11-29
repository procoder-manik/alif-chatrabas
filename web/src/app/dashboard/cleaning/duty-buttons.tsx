"use client";

import { useState, useTransition } from "react";
import { Check, Repeat, X } from "lucide-react";
import { ActionForm, Submit, type ActionResult } from "@/components/forms";
import { Modal } from "@/components/modal";
import { decideCleaning, markCleaned, markMissed, reassignDuty } from "./actions";

export function DutyActions({
  id, name, date, toilet, canDone, canManage, members,
}: {
  id: string; name: string; date: string; toilet: string; canDone: boolean; canManage: boolean; members: { id: string; name: string }[];
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string>();
  const [open, setOpen] = useState(false);
  const run = (fn: () => Promise<ActionResult>) => start(async () => setMsg((await fn()).error));
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {canDone && (
        <button type="button" disabled={pending} onClick={() => run(() => markCleaned(id))} className="btn-accent h-7 px-2 text-xs" title="সম্পন্ন">
          <Check className="size-3.5" /> সম্পন্ন
        </button>
      )}
      {canManage && (
        <>
          <button type="button" disabled={pending} onClick={() => run(() => markMissed(id))} className="btn-ghost h-7 px-2 text-xs text-danger" title="মিস">
            <X className="size-3.5" /> মিস
          </button>
          <button type="button" onClick={() => setOpen(true)} className="btn-ghost h-7 px-2 text-xs" title="বদলি">
            <Repeat className="size-3.5" /> বদলি
          </button>
          <Modal open={open} onClose={() => setOpen(false)} title="বদলি দিন" description={`${date}, ${toilet} — এখন ${name}। আগের দায়িত্ব ইতিহাসে থেকে যাবে।`} width="max-w-md">
            <ActionForm action={reassignDuty} onSuccess={() => setOpen(false)} className="space-y-4">
              <input type="hidden" name="id" value={id} />
              <label className="block text-sm font-medium text-slate">
                নতুন দায়িত্বপ্রাপ্ত
                <select name="member_id" required defaultValue="" className="field mt-1.5">
                  <option value="" disabled>বাছাই করুন</option>
                  {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </label>
              <label className="block text-sm font-medium text-slate">
                কারণ (ঐচ্ছিক)
                <input name="note" className="field mt-1.5" placeholder="যেমন: বাড়ি গেছেন" />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setOpen(false)} className="btn-outline">ফিরে যান</button>
                <Submit>বদলি নিশ্চিত করুন</Submit>
              </div>
            </ActionForm>
          </Modal>
        </>
      )}
      {msg && <span role="alert" className="w-full text-xs text-danger">{msg}</span>}
    </span>
  );
}

/** Manager: approve a reported turn, or send it back to the member. */
export function CleaningDecision({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string>();
  const go = (ok: boolean) => start(async () => setMsg((await decideCleaning(id, ok)).error));
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <button type="button" disabled={pending} onClick={() => go(true)} className="btn-accent h-7 px-2 text-xs">
        <Check className="size-3.5" /> অনুমোদন
      </button>
      <button type="button" disabled={pending} onClick={() => go(false)} className="btn-ghost h-7 px-2 text-xs text-danger">
        <X className="size-3.5" /> ফেরত
      </button>
      {msg && <span role="alert" className="text-xs text-danger">{msg}</span>}
    </span>
  );
}
