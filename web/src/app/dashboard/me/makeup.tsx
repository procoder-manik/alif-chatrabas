"use client";

import { useState } from "react";
import { CalendarClock, Check, X } from "lucide-react";
import { Modal } from "@/components/modal";
import { ActionForm, Submit } from "@/components/forms";
import { ActionButton } from "@/components/action-button";
import { decideMakeup, requestMakeup } from "./makeup-actions";
import { dateBn } from "@/lib/format";

// same style as the rest of the app ("5 ডিসেম্বর, শনিবার"): Bangla ১ and ৭ look alike on phones
const bnDate = (iso: string) => dateBn(iso, true);

/**
 * Ask to hand a turn to someone else and/or do it oneself on another date. Works for a missed turn
 * (approval withdraws its fine) and for a coming one.
 */
export function MakeupButton({
  kind, dutyId, label, today, members, upcoming = false, suggest = [], buttonLabel, swaps = [],
}: {
  kind: "cleaning" | "market"; dutyId: string; label: string; today: string; members: { id: string; name: string }[];
  upcoming?: boolean; suggest?: string[]; buttonLabel?: string;
  /** everyone's coming turns of this kind, to swap dates with the chosen person */
  swaps?: { dutyId: string; memberId: string; date: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [who, setWho] = useState("");
  const [swap, setSwap] = useState("");
  const theirs = swaps.filter((x) => x.memberId === who && x.dutyId !== dutyId);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-outline h-8 px-3 text-xs">
        <CalendarClock className="size-3.5" /> {buttonLabel ?? (upcoming ? "বদলি / তারিখ বদল" : "আবেদন করুন")}
      </button>
      {open && (
        <Modal
          open
          onClose={() => setOpen(false)}
          title={upcoming ? "বদলি বা তারিখ বদলের আবেদন" : "মিস হওয়া দায়িত্বের আবেদন"}
          description={
            upcoming
              ? `${label} — সেদিন না পারলে কে আপনার জায়গায় করবেন, আর চাইলে আপনি কবে করবেন জানান।`
              : `${label} — সেদিন কে আপনার হয়ে করেছেন বা করবেন, আর চাইলে আপনি কবে করবেন জানান। অনুমোদন পেলে জরিমানা মাফ হবে।`
          }
          width="max-w-md"
        >
          <ActionForm action={requestMakeup} onSuccess={() => setOpen(false)} className="space-y-4">
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="duty_id" value={dutyId} />
            <label className="block text-sm font-medium text-slate">
              {upcoming ? "সেদিন আপনার জায়গায় কে করবেন" : "সেদিন আপনার হয়ে কে করেছেন / করবেন"}
              <select name="replacement" value={who} onChange={(e) => { setWho(e.target.value); setSwap(""); }} className="field mt-1.5">
                <option value="">— কেউ না —</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
            <input type="hidden" name="swap" value={swap} />
            {who && theirs.length > 0 && (
              <div className="rounded-xl bg-emerald-50 p-3 text-sm">
                <p className="font-semibold text-emerald-800">তাঁর {kind === "market" ? "বাজারের" : "টয়লেটের"} তারিখ — একটি বাছলে অদলবদল হবে</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {theirs.map((x) => (
                    <button
                      key={x.dutyId}
                      type="button"
                      onClick={() => { setSwap(swap === x.dutyId ? "" : x.dutyId); setDate(""); }}
                      className={`chip h-8 text-xs ${swap === x.dutyId ? "border-emerald-600 bg-emerald-600 text-white" : "bg-white"}`}
                    >
                      {bnDate(x.date)}
                    </button>
                  ))}
                </div>
                {swap && <p className="mt-2 text-xs text-emerald-800">অনুমোদন পেলে তিনি আপনার দিনে, আর আপনি তাঁর এই দিনে করবেন।</p>}
              </div>
            )}
            {!swap && <div className="text-sm font-medium text-slate">
              আপনি নিজে কোন তারিখে করবেন (ঐচ্ছিক)
              {suggest.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {suggest.map((d, i) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDate(d)}
                      className={`chip h-8 text-xs ${date === d ? "border-emerald-600 bg-emerald-50 text-emerald-700" : ""}`}
                    >
                      {i === 0 ? "পরের পালা" : i === 1 ? "তার পরেরটা" : ""} {bnDate(d)}
                    </button>
                  ))}
                </div>
              )}
              <input type="date" name="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} className="field mt-1.5" />
            </div>}
            <label className="block text-sm font-medium text-slate">কারণ (ঐচ্ছিক)
              <input name="note" maxLength={200} className="field mt-1.5" placeholder="যেমন: বাড়িতে ছিলাম" />
            </label>
            <p className="text-xs text-muted">বদলি অথবা নিজের তারিখ — অন্তত একটি দিন। ম্যানেজার অনুমোদন দিলে দায়িত্ব সেভাবে বদলে যাবে।</p>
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
  const [ask, setAsk] = useState(false);
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const reject = async () => {
    setBusy(true);
    const r = await decideMakeup(id, false, note);
    setBusy(false);
    if (r.error) setErr(r.error);
    else setAsk(false);
  };
  return (
    <span className="flex flex-wrap justify-end gap-1.5">
      <ActionButton run={() => decideMakeup(id, true)} className="btn-primary h-8 px-3 text-xs"><Check className="size-3.5" /> অনুমোদন</ActionButton>
      <button type="button" onClick={() => setAsk(true)} className="btn-ghost h-8 px-2 text-xs text-danger"><X className="size-3.5" /> বাতিল</button>
      {ask && (
        <Modal open onClose={() => setAsk(false)} title="আবেদন বাতিল" description="কেন গ্রহণ করা হলো না লিখুন — সদস্য তাঁর হিসাবে দেখবেন; দায়িত্ব ও জরিমানা আগের মতোই থাকবে।" width="max-w-md">
          <div className="space-y-4">
            <label className="block text-sm font-medium text-slate">কারণ
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={300} autoFocus className="field mt-1.5" placeholder="যেমন: বদলি সদস্য রাজি হননি" />
            </label>
            {err && <p role="alert" className="text-sm text-danger">{err}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAsk(false)} className="btn-outline">ফিরে যান</button>
              <button type="button" onClick={reject} disabled={busy || note.trim().length < 3} className="btn-primary bg-danger hover:bg-danger/90">
                {busy ? <><span className="spinner" aria-hidden /> হচ্ছে…</> : "বাতিল নিশ্চিত করুন"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </span>
  );
}
