"use client";

import { useState, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Modal } from "@/components/modal";
import { saveMemberDeposits } from "./actions";

export type DepositEntry = { id: string; date: string; amount: number; rice: number };
export type MemberDepositInfo = {
  memberId: string;
  name: string;
  entries: DepositEntry[];
  /** previous month's rice as the system sees it now (+ extra, − owed) */
  riceOpening: number;
  /** set by hand earlier? */
  riceOpeningTyped: boolean;
  riceUsed: number;
};

type Row = { key: string; id: string | null; date: string; value: string };
const n = (s: string) => (s.trim() === "" ? 0 : Number(s));
const fmt = (x: number) => (Number.isInteger(x) ? x.toLocaleString("en-IN") : x.toLocaleString("en-IN", { maximumFractionDigits: 2 }));
let seq = 0;

export function MemberDepositsButton({ info, periodId, today, min, max }: { info: MemberDepositInfo; periodId: string; today: string; min: string; max: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-outline h-8 px-3 text-xs">
        <Pencil className="size-3.5" /> জমা
      </button>
      {open && <Editor info={info} periodId={periodId} today={today} min={min} max={max} onClose={() => setOpen(false)} />}
    </>
  );
}

function Editor({ info, periodId, today, min, max, onClose }: { info: MemberDepositInfo; periodId: string; today: string; min: string; max: string; onClose: () => void }) {
  const start = (kind: "money" | "rice"): Row[] => {
    const rows = info.entries
      .filter((e) => (kind === "money" ? e.amount > 0 : e.rice > 0))
      .map((e) => ({ key: `${kind}-${e.id}`, id: e.id, date: e.date, value: String(kind === "money" ? e.amount : e.rice) }));
    return rows.length ? rows : [{ key: `${kind}-new-${seq++}`, id: null, date: today, value: "" }];
  };
  const [money, setMoney] = useState<Row[]>(() => start("money"));
  const [rice, setRice] = useState<Row[]>(() => start("rice"));
  const [prevKind, setPrevKind] = useState<"extra" | "owed">(info.riceOpening < 0 ? "owed" : "extra");
  const [prev, setPrev] = useState(info.riceOpening === 0 ? "" : String(Math.abs(info.riceOpening)));
  const [err, setErr] = useState<string>();
  const [pending, startT] = useTransition();

  const moneyTotal = money.reduce((s, r) => s + n(r.value), 0);
  const riceIn = rice.reduce((s, r) => s + n(r.value), 0);
  const opening = (prevKind === "owed" ? -1 : 1) * n(prev);
  const riceLeft = opening + riceIn - info.riceUsed;
  const openingChanged = opening !== info.riceOpening;

  const save = () =>
    startT(async () => {
      setErr(undefined);
      const clean = (rows: Row[]) => rows.filter((r) => n(r.value) > 0);
      const r = await saveMemberDeposits({
        periodId,
        memberId: info.memberId,
        money: clean(money).map((x) => ({ id: x.id, date: x.date, amount: n(x.value) })),
        rice: clean(rice).map((x) => ({ id: x.id, date: x.date, pots: n(x.value) })),
        riceOpening: openingChanged || info.riceOpeningTyped ? opening : null,
      });
      if (r.error) setErr(r.error);
      else onClose();
    });

  return (
    <Modal open onClose={onClose} title={`${info.name} — জমার হিসাব`} description="এ মাসে যতবার জমা দিয়েছেন, প্রতিটি আলাদা সারিতে — তারিখ আর পরিমাণ" width="max-w-xl">
      <div className="space-y-5">
        <Section
          title="টাকা জমা"
          unit="৳"
          rows={money}
          setRows={setMoney}
          step="1"
          today={today}
          min={min}
          max={max}
          footer={<>মোট জমা: <b className="text-navy">৳{fmt(moneyTotal)}</b> <span className="text-muted">({money.filter((r) => n(r.value) > 0).length} বারে)</span></>}
        />

        <div className="rounded-2xl bg-canvas p-3 sm:p-4">
          <p className="text-sm font-bold text-navy">চাল (পট)</p>
          <div className="mt-3">
            <p className="text-xs font-medium text-slate">আগের মাসের চাল</p>
            <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2 sm:grid-cols-[1fr_7rem]">
              <div className="grid grid-cols-2 rounded-xl bg-white p-1 ring-1 ring-line">
                {(["extra", "owed"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setPrevKind(k)}
                    className={`rounded-lg py-1.5 text-sm font-semibold ${prevKind === k ? (k === "extra" ? "bg-emerald-600 text-white" : "bg-danger text-white") : "text-ink-soft"}`}
                  >
                    {k === "extra" ? "জমা ছিল" : "বকেয়া ছিল"}
                  </button>
                ))}
              </div>
              <input type="number" min={0} step="0.5" inputMode="decimal" value={prev} onChange={(e) => setPrev(e.target.value)} placeholder="০" className="field min-w-0 text-right" aria-label="আগের মাসের পট" />
            </div>
          </div>
          <div className="mt-4">
            <Section title="এ মাসে চাল জমা" unit="পট" rows={rice} setRows={setRice} step="0.5" today={today} min={min} max={max} bare />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <Box label="আগের" value={`${opening < 0 ? "−" : ""}${fmt(Math.abs(opening))}`} />
            <Box label="+ জমা" value={fmt(riceIn)} />
            <Box label="− খরচ" value={fmt(info.riceUsed)} hint="মিল থেকে" />
            <Box label={riceLeft < 0 ? "বকেয়া" : "জমা আছে"} value={fmt(Math.abs(riceLeft))} tone={riceLeft < 0 ? "due" : "ok"} />
          </dl>
        </div>

        {err && <p role="alert" className="rounded-xl bg-danger/5 px-3 py-2 text-sm text-danger">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-outline">ফিরে যান</button>
          <button type="button" onClick={save} disabled={pending} className="btn-primary">
            {pending ? <><span className="spinner" aria-hidden /> সংরক্ষণ হচ্ছে…</> : "সংরক্ষণ করুন"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function Section({
  title, unit, rows, setRows, step, today, min, max, footer, bare,
}: {
  title: string; unit: string; rows: Row[]; setRows: (f: (r: Row[]) => Row[]) => void; step: string;
  today: string; min: string; max: string; footer?: React.ReactNode; bare?: boolean;
}) {
  const edit = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  return (
    <div className={bare ? "" : "rounded-2xl bg-canvas p-3 sm:p-4"}>
      <p className={bare ? "text-xs font-medium text-slate" : "text-sm font-bold text-navy"}>{title}</p>
      <ul className="mt-2 space-y-2">
        {rows.map((r, i) => (
          <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_5.5rem_2rem] items-center gap-1.5 sm:grid-cols-[1.5rem_minmax(0,1fr)_7rem_2.25rem] sm:gap-2">
            <span className="hidden text-center text-xs font-semibold text-muted sm:block">{i + 1}.</span>
            <input type="date" value={r.date} min={min} max={max} onChange={(e) => edit(r.key, { date: e.target.value })} className="field min-w-0 px-2 text-sm" aria-label={`${title} ${i + 1} তারিখ`} />
            <label className="relative block min-w-0">
              <input type="number" min={0} step={step} inputMode="decimal" value={r.value} onChange={(e) => edit(r.key, { value: e.target.value })} placeholder="০" className="field min-w-0 pl-2 pr-7 text-right" aria-label={`${title} ${i + 1} পরিমাণ`} />
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted">{unit}</span>
            </label>
            <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="btn-ghost size-9 justify-self-center px-0 text-muted hover:text-danger" aria-label="এই সারি মুছুন">
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => setRows((rs) => [...rs, { key: `n-${seq++}`, id: null, date: today, value: "" }])} className="chip h-8 text-xs">
          <Plus className="size-3.5" /> আরেকবার জমা
        </button>
        {footer && <p className="text-sm text-slate">{footer}</p>}
      </div>
    </div>
  );
}

function Box({ label, value, tone, hint }: { label: string; value: string; tone?: "ok" | "due"; hint?: string }) {
  return (
    <div className={`rounded-xl bg-white px-3 py-2 ring-1 ring-line ${tone === "due" ? "text-danger" : tone === "ok" ? "text-emerald-700" : "text-navy"}`}>
      <dt className="text-xs text-muted">{label}{hint && <span className="ml-1 text-[0.65rem]">({hint})</span>}</dt>
      <dd className="text-lg font-bold tabular-nums">{value}</dd>
    </div>
  );
}
