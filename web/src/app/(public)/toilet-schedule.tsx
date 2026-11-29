"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, LayoutGrid, Table2, XCircle } from "lucide-react";
import { dateBn } from "@/lib/format";

export type DutyCell = { toilet: string; name: string; status: string };
export type DutyWeek = { date: string; names: DutyCell[] };

/** done → green, past and not done → red, upcoming → neutral */
const state = (d: DutyCell, date: string, today: string) =>
  d.status === "done" ? "done" : d.status === "missed" || date < today ? "due" : "upcoming";

const CHIP = {
  done: "bg-emerald/10 text-emerald-600 ring-emerald/20",
  due: "bg-danger/10 text-danger ring-danger/25",
  upcoming: "bg-canvas text-ink-soft ring-line",
} as const;

function Chip({ d, date, today }: { d: DutyCell; date: string; today: string }) {
  const s = state(d, date, today);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${CHIP[s]}`}>
      {s === "done" ? <CheckCircle2 className="size-3.5" /> : s === "due" ? <XCircle className="size-3.5" /> : null}
      {d.name}
      <span className="sr-only">{s === "done" ? " (পরিষ্কার করেছেন)" : s === "due" ? " (করেননি)" : " (সামনে)"}</span>
    </span>
  );
}

/**
 * The whole rota for everyone: an alert of turns not done, then the schedule as a table or as
 * cards (toggle) so the two layouts can be compared.
 */
export function ToiletSchedule({ weeks, today, nextDate }: { weeks: DutyWeek[]; today: string; nextDate?: string }) {
  const [view, setView] = useState<"table" | "cards">("cards");
  const overdue = weeks.flatMap((w) => w.names.filter((d) => state(d, w.date, today) === "due").map((d) => ({ ...d, date: w.date })));
  const toilets = [...new Set(weeks.flatMap((w) => w.names.map((d) => d.toilet)))].sort();

  return (
    <div className="mt-4 space-y-4">
      {overdue.length > 0 && (
        <div className="rounded-[1.5rem] border border-danger/20 bg-danger/5 p-5">
          <p className="flex items-center gap-2 font-bold text-danger"><AlertTriangle className="size-5" /> পরিষ্কার বাকি আছে — {overdue.length}টি</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {overdue.map((d) => (
              <li key={`${d.date}-${d.toilet}`} className="rounded-full bg-white px-3 py-1.5 text-sm text-danger ring-1 ring-danger/25">
                <b>{d.name}</b> · {dateBn(d.date)} · টয়লেট {d.toilet.slice(2)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex flex-wrap gap-3 text-xs text-muted">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-emerald" /> করেছেন</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-danger" /> করেননি</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-line" /> সামনে</span>
        </p>
        <div role="group" aria-label="দেখার ধরন" className="flex rounded-full border border-white bg-white p-1 shadow-[var(--shadow-soft)]">
          {([["cards", "কার্ড", LayoutGrid], ["table", "টেবিল", Table2]] as const).map(([k, label, Icon]) => (
            <button
              key={k}
              type="button"
              aria-pressed={view === k}
              onClick={() => setView(k)}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ${view === k ? "bg-[linear-gradient(135deg,#2563eb,#0ea5e9)] text-white" : "text-ink-soft"}`}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      {view === "table" ? (
        <div className="scroll-x overflow-hidden rounded-[1.5rem] border border-white bg-white shadow-[var(--shadow-soft)]">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead>
              <tr className="bg-brand-50 text-xs text-muted">
                <th scope="col" className="px-4 py-3 font-semibold">তারিখ</th>
                {toilets.map((t) => <th key={t} scope="col" className="px-4 py-3 font-semibold">টয়লেট {t.slice(2)}</th>)}
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => {
                const isNext = w.date === nextDate;
                const past = w.date < today;
                return (
                  <tr key={w.date} className={`border-t border-line ${isNext ? "bg-brand-50/60" : ""}`}>
                    <th scope="row" className="whitespace-nowrap px-4 py-3 font-semibold text-ink">
                      {dateBn(w.date)}
                      {isNext ? (
                        <span className="ml-2 rounded-full bg-brand px-2 py-0.5 text-[0.65rem] font-semibold text-white">পরের পালা</span>
                      ) : past ? (
                        <span className="ml-2 text-[0.65rem] font-medium text-muted">আগের</span>
                      ) : null}
                    </th>
                    {toilets.map((t) => {
                      const d = w.names.find((x) => x.toilet === t);
                      return <td key={t} className="px-4 py-3">{d ? <Chip d={d} date={w.date} today={today} /> : <span className="text-muted">—</span>}</td>;
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {weeks.map((w) => {
            const isNext = w.date === nextDate;
            const hasDue = w.names.some((d) => state(d, w.date, today) === "due");
            return (
              <li key={w.date} className={`rounded-2xl border bg-white p-4 shadow-[var(--shadow-soft)] ${hasDue ? "border-danger/30" : isNext ? "border-brand/30" : "border-white"}`}>
                <p className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-ink">{dateBn(w.date)}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${hasDue ? "bg-danger/10 text-danger" : isNext ? "bg-brand-50 text-brand-600" : w.date < today ? "bg-emerald/10 text-emerald-600" : "bg-canvas text-muted"}`}>
                    {hasDue ? "বাকি আছে" : isNext ? "পরের পালা" : w.date < today ? "সম্পন্ন" : "সামনে"}
                  </span>
                </p>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {w.names.map((d) => <li key={d.toilet}><Chip d={d} date={w.date} today={today} /></li>)}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
