"use client";

import { useMemo, useState, useTransition } from "react";
import { Copy } from "lucide-react";
import { saveRiceDay } from "./actions";

/** count = saved value or, if nothing typed that day, what the meals give; auto = meals × own pots */
export type RiceRow = { memberId: string; name: string; count: number; auto: number; typed: boolean };

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export function RiceSheet({ date, initial, editable }: { date: string; initial: RiceRow[]; editable: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [rows, setRows] = useState(initial);
  const [msg, setMsg] = useState<{ ok?: boolean; error?: string; message?: string }>();
  const [pending, start] = useTransition();
  const changed = useMemo(() => rows.filter((r, i) => r.count !== saved[i].count).length, [rows, saved]);
  const total = rows.reduce((s, r) => s + r.count, 0);

  const set = (id: string, v: number) => {
    setRows((rs) => rs.map((r) => (r.memberId === id ? { ...r, count: Math.max(0, Math.min(6, v)) } : r)));
    setMsg(undefined);
  };

  return (
    <div className="space-y-4">
      {editable && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => { setRows((rs) => rs.map((r) => ({ ...r, count: r.auto }))); setMsg(undefined); }} className="chip">
            <Copy className="size-4" /> মিল অনুযায়ী বসান
          </button>
          <span className="text-xs text-muted">কিছু না লিখলেও মিল অনুযায়ী নিজে থেকে গোনা হয় (প্রত্যেকের নিজের পট হিসাবে)। কেউ বেশি-কম খেলে শুধু তারটা বদলান।</span>
        </div>
      )}

      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((r, i) => (
          <li key={r.memberId} className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 ${r.count !== saved[i].count ? "border-amber/50 bg-amber/5" : "border-line bg-surface"}`}>
            <span className="min-w-0">
              <span className="block truncate font-semibold text-navy">{r.name}</span>
              <span className="text-xs text-muted">মিল অনুযায়ী {fmt(r.auto)} পট{r.typed ? " · হাতে লেখা" : ""}</span>
            </span>
            <span className="flex items-center gap-1">
              <button type="button" disabled={!editable || r.count <= 0} onClick={() => set(r.memberId, r.count - 0.5)} className="size-9 rounded-lg border border-line text-lg font-bold text-navy hover:bg-canvas disabled:opacity-30" aria-label={`${r.name} কমান`}>−</button>
              <span className="w-10 text-center text-lg font-bold tabular-nums text-navy" aria-live="polite">{fmt(r.count)}</span>
              <button type="button" disabled={!editable || r.count >= 6} onClick={() => set(r.memberId, r.count + 0.5)} className="size-9 rounded-lg border border-line text-lg font-bold text-navy hover:bg-canvas disabled:opacity-30" aria-label={`${r.name} বাড়ান`}>+</button>
            </span>
          </li>
        ))}
      </ul>

      {editable && (
        <div className={`${changed || msg ? "sticky bottom-4 z-10 shadow-lg" : ""} panel flex flex-wrap items-center gap-3 p-3`}>
          <button
            type="button"
            disabled={pending || !changed}
            onClick={() => start(async () => {
              const res = await saveRiceDay({ date, rows: rows.map((r) => ({ memberId: r.memberId, count: r.count })) });
              setMsg(res);
              if (res.ok) setSaved(rows);
            })}
            className="btn-primary"
          >
            {pending ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
          </button>
          <span className="text-sm text-muted">আজ মোট {fmt(total)}</span>
          <span role="status" className={`ml-auto text-sm ${msg?.error ? "text-danger" : msg?.ok ? "text-emerald-600" : "text-muted"}`}>
            {msg?.error ?? msg?.message ?? (changed ? `${changed} জনের পরিবর্তন সংরক্ষণ হয়নি` : "সব সংরক্ষিত")}
          </span>
        </div>
      )}
    </div>
  );
}
