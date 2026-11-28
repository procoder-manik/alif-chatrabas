"use client";

import { useMemo, useState, useTransition } from "react";
import { CheckCircle2, ClipboardCheck, Plus, Save, Trash2 } from "lucide-react";
import { saveMarketSheet } from "../actions";

export type SheetRow = {
  key: string;
  groceryItemId: number | null;
  name: string;
  qty: string;
  unit: string;
  rate: string;
  amount: string;
  /** from the menu: planned quantity and its estimated cost */
  plannedQty: number | null;
  plannedAmount: number | null;
};

const toNum = (s: string) => (s.trim() === "" ? null : Number(s));
const money = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export function MarketSheet({
  dayId,
  initial,
  editable,
  canComplete,
  advance,
  approval,
  approved,
}: {
  dayId: string;
  initial: SheetRow[];
  editable: boolean;
  canComplete: boolean;
  advance: number | null;
  approval: string;
  approved: boolean;
}) {
  const [rows, setRows] = useState(initial);
  const hasPlan = initial.some((r) => r.plannedQty != null || r.plannedAmount != null);
  const [onlyBought, setOnlyBought] = useState(!editable || hasPlan);
  const [result, setResult] = useState<{ ok?: boolean; error?: string; message?: string }>();
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();

  const total = useMemo(() => rows.reduce((s, r) => s + (toNum(r.amount) ?? 0), 0), [rows]);
  const bought = rows.filter((r) => (toNum(r.amount) ?? 0) > 0 || (toNum(r.qty) ?? 0) > 0).length;
  const planned = (r: SheetRow) => r.plannedQty != null || r.plannedAmount != null;
  const shown = onlyBought ? rows.filter((r) => r.amount || r.qty || !r.groceryItemId || planned(r)) : rows;
  const plannedTotal = rows.reduce((s, r) => s + (r.plannedAmount ?? 0), 0);

  /** Copy the menu's list into the empty boxes — the shopper then fixes what was different. */
  function fillFromPlan() {
    setDirty(true);
    setResult(undefined);
    setRows((rs) =>
      rs.map((r) =>
        planned(r) && !r.qty && !r.amount
          ? { ...r, qty: r.plannedQty == null ? "" : String(r.plannedQty), amount: r.plannedAmount == null ? "" : String(r.plannedAmount), rate: "" }
          : r,
      ),
    );
  }

  function edit(key: string, field: "qty" | "unit" | "rate" | "amount" | "name", value: string) {
    setDirty(true);
    setResult(undefined);
    setRows((rs) =>
      rs.map((r) => {
        if (r.key !== key) return r;
        const next = { ...r, [field]: value };
        // quantity × rate fills the price; typing the price directly is also allowed
        if ((field === "qty" || field === "rate") && toNum(next.qty) != null && toNum(next.rate) != null) {
          next.amount = String(Math.round(toNum(next.qty)! * toNum(next.rate)! * 100) / 100);
        }
        if (field === "amount") next.rate = "";
        return next;
      }),
    );
  }

  function addCustom() {
    setDirty(true);
    setOnlyBought(false);
    setRows((rs) => [...rs, { key: `new-${Date.now()}`, groceryItemId: null, name: "", qty: "", unit: "", rate: "", amount: "", plannedQty: null, plannedAmount: null }]);
  }

  function save(complete: boolean) {
    start(async () => {
      const res = await saveMarketSheet({
        dayId,
        complete,
        lines: rows.map((r) => ({
          groceryItemId: r.groceryItemId,
          name: r.name,
          qty: toNum(r.qty),
          unit: r.unit || null,
          amount: toNum(r.amount),
          plannedQty: r.plannedQty,
          plannedAmount: r.plannedAmount,
        })),
      });
      setResult(res);
      if (res.ok) setDirty(false);
    });
  }

  const cell = "h-10 w-40 max-w-[60vw] rounded-lg border border-line bg-canvas px-2 text-right tabular-nums outline-none focus:border-navy/40 focus:bg-surface md:h-9 md:w-full md:border-transparent md:bg-transparent md:hover:border-line disabled:hover:border-transparent";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <label className="flex items-center gap-2 text-sm text-slate">
          <input type="checkbox" checked={onlyBought} onChange={(e) => setOnlyBought(e.target.checked)} className="size-4 accent-navy" />
          {hasPlan ? "শুধু তালিকার ও কেনা আইটেম" : `শুধু কেনা আইটেম দেখান (${bought})`}
        </label>
        <div className="flex flex-wrap gap-2">
          {editable && hasPlan && (
            <button type="button" onClick={fillFromPlan} className="chip">
              <ClipboardCheck className="size-4" /> তালিকা অনুযায়ী বসান
            </button>
          )}
          {editable && (
            <button type="button" onClick={addCustom} className="chip">
              <Plus className="size-4" /> নতুন আইটেম
            </button>
          )}
        </div>
      </div>

      {/* Paper / PDF: only what was bought, read-only */}
      <div className="print-only">
        <table className="print-table">
          <thead>
            <tr>
              <th className="w-10">#</th>
              <th>দ্রব্যের নাম</th>
              <th className="num">পরিমাণ</th>
              <th className="num">দর (৳)</th>
              <th className="num">মূল্য (৳)</th>
            </tr>
          </thead>
          <tbody>
            {rows
              .filter((r) => (toNum(r.amount) ?? 0) > 0 || (toNum(r.qty) ?? 0) > 0)
              .map((r, i) => (
                <tr key={r.key}>
                  <td>{i + 1}</td>
                  <td className="font-medium">{r.name}</td>
                  <td className="num">{r.qty ? `${r.qty} ${r.unit}` : ""}</td>
                  <td className="num">{r.rate}</td>
                  <td className="num font-semibold">{r.amount ? money(Number(r.amount)) : ""}</td>
                </tr>
              ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={4} className="num">সর্বমোট বাজার</th>
              <td className="num text-base">{money(total)}</td>
            </tr>
            {advance != null && (
              <tr>
                <th colSpan={4} className="num">অগ্রিম {money(advance)} — {advance - total >= 0 ? "ফেরত দেবেন" : "বাজারকারী পাবেন"}</th>
                <td className="num">{money(Math.abs(advance - total))}</td>
              </tr>
            )}
          </tfoot>
        </table>
        <p className={`print-keep mt-4 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold ${approved ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
          {approved ? "✔" : "⏳"} ম্যানেজারের অনুমোদন: {approval}
        </p>
      </div>

      <div className="panel scroll-x print:hidden">
        <table className="stack data-table min-w-[40rem]">
          <thead>
            <tr>
              <th className="w-10">#</th>
              <th>দ্রব্যের নাম</th>
              {hasPlan && <th className="w-32">যা কিনতে হবে</th>}
              <th className="w-24 text-right">পরিমাণ</th>
              <th className="w-24">একক</th>
              <th className="w-28 text-right">দর (৳)</th>
              <th className="w-32 text-right">মূল্য (৳)</th>
              {editable && <th className="w-10" />}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={r.key} className={(toNum(r.amount) ?? 0) > 0 ? "bg-emerald/5" : undefined}>
                <td className="stack-hide text-muted tabular-nums">{i + 1}</td>
                <td data-label="দ্রব্য" className="font-medium text-navy">
                  {r.groceryItemId ? (
                    r.name
                  ) : (
                    <input
                      value={r.name}
                      onChange={(e) => edit(r.key, "name", e.target.value)}
                      disabled={!editable}
                      placeholder="আইটেমের নাম"
                      aria-label="নতুন আইটেমের নাম"
                      className="h-9 w-full rounded-lg border border-line px-2 outline-none focus:border-navy/40"
                    />
                  )}
                </td>
                {hasPlan && (
                  <td data-label="যা কিনতে হবে" className="whitespace-nowrap text-sm text-slate">
                    {planned(r) ? (
                      <>
                        {r.plannedQty != null && <span className="font-medium text-navy">{r.plannedQty} {r.unit}</span>}
                        {r.plannedAmount != null && <span className="ml-1 text-muted">≈ {money(r.plannedAmount)}</span>}
                      </>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                )}
                <td data-label="পরিমাণ"><input inputMode="decimal" value={r.qty} disabled={!editable} onChange={(e) => edit(r.key, "qty", e.target.value)} aria-label={`${r.name} পরিমাণ`} className={cell} /></td>
                <td data-label="একক"><input value={r.unit} disabled={!editable} onChange={(e) => edit(r.key, "unit", e.target.value)} placeholder="কেজি" aria-label={`${r.name} একক`} className={`${cell} text-left`} /></td>
                <td data-label="দর (৳)"><input inputMode="decimal" value={r.rate} disabled={!editable} onChange={(e) => edit(r.key, "rate", e.target.value)} aria-label={`${r.name} দর`} className={cell} /></td>
                <td data-label="মূল্য (৳)"><input inputMode="decimal" value={r.amount} disabled={!editable} onChange={(e) => edit(r.key, "amount", e.target.value)} aria-label={`${r.name} মূল্য`} className={`${cell} font-semibold text-navy`} /></td>
                {editable && (
                  <td>
                    {(r.qty || r.amount || !r.groceryItemId) && (
                      <button
                        type="button"
                        onClick={() => {
                          setDirty(true);
                          setRows((rs) => (r.groceryItemId ? rs.map((x) => (x.key === r.key ? { ...x, qty: "", unit: "", rate: "", amount: "" } : x)) : rs.filter((x) => x.key !== r.key)));
                        }}
                        className="btn-ghost h-8 px-2 text-muted hover:text-danger"
                        aria-label={`${r.name || "আইটেম"} মুছুন`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-navy/20 bg-canvas">
              <th colSpan={hasPlan ? 6 : 5} className="px-4 py-3 text-right text-base font-bold text-navy">
                সর্বমোট বাজার
                {hasPlan && <span className="block text-xs font-medium text-muted">মেনু অনুযায়ী আনুমানিক {money(plannedTotal)}</span>}
              </th>
              <td className="px-4 py-3 text-right text-lg font-extrabold tabular-nums text-navy">{money(total)}</td>
              {editable && <td />}
            </tr>
            {advance != null && (
              <tr className="bg-canvas">
                <th colSpan={hasPlan ? 6 : 5} className="px-4 pb-3 text-right text-sm font-medium text-slate">
                  অগ্রিম {money(advance)} — {advance - total >= 0 ? "ফেরত দেবেন" : "বাজারকারী পাবেন"}
                </th>
                <td className={`px-4 pb-3 text-right font-bold tabular-nums ${advance - total >= 0 ? "text-emerald-600" : "text-danger"}`}>
                  {money(Math.abs(advance - total))}
                </td>
                {editable && <td />}
              </tr>
            )}
          </tfoot>
        </table>
      </div>

      {editable && (
        <div className={`${dirty || result ? "sticky bottom-4 z-10 shadow-lg" : ""} panel flex flex-wrap items-center gap-3 p-3 print:hidden`}>
          <button type="button" disabled={pending || !dirty} onClick={() => save(false)} className="btn-outline">
            <Save className="size-4" /> {pending ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
          </button>
          {canComplete && (
            <button type="button" disabled={pending || total <= 0} onClick={() => save(true)} className="btn-accent">
              <CheckCircle2 className="size-4" /> সংরক্ষণ ও বাজার সম্পন্ন
            </button>
          )}
          <p role="status" className={`ml-auto text-sm ${result?.error ? "text-danger" : result?.ok ? "text-emerald-600" : "text-muted"}`}>
            {result?.error ?? result?.message ?? (dirty ? "পরিবর্তন সংরক্ষণ হয়নি" : "সব সংরক্ষিত")}
          </p>
        </div>
      )}
    </div>
  );
}
