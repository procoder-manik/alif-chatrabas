"use client";

import { useMemo, useState, useTransition } from "react";
import type { MealRow } from "@/lib/data/dashboard";
import { allowHeld, saveMeals, type SaveResult } from "./actions";

const HALF = 0.5;
const fmt = (n: number) => (n === 0 ? "০" : n === 0.5 ? "½" : Number.isInteger(n) ? String(n) : `${Math.floor(n)}½`);
const dayMeals = (r: MealRow) => (r.lunch ? HALF : 0) + (r.night ? HALF : 0);
const guestMeals = (r: MealRow) => (r.guestLunch + r.guestNight) * HALF;
const same = (a: MealRow, b: MealRow) =>
  a.lunch === b.lunch && a.night === b.night && a.guestLunch === b.guestLunch && a.guestNight === b.guestNight &&
  a.riceLunch === b.riceLunch && a.riceNight === b.riceNight;
const potFmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Ticking a meal fills that meal's rice with the person's usual pots — unless the rice was already changed by hand. */
function withRice(r: MealRow, patch: Partial<MealRow>): MealRow {
  const next = { ...r, ...patch };
  const pl = r.hold?.rice ? 0 : r.potLunch;
  const pn = r.hold?.rice ? 0 : r.potNight;
  if ("lunch" in patch && r.riceLunch === (r.lunch ? pl : 0)) next.riceLunch = next.lunch ? pl : 0;
  if ("night" in patch && r.riceNight === (r.night ? pn : 0)) next.riceNight = next.night ? pn : 0;
  return next;
}

export function MealSheet({ date, initial, editable }: { date: string; initial: MealRow[]; editable: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [rows, setRows] = useState(initial);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<SaveResult>();
  const [pending, start] = useTransition();

  const changed = useMemo(() => new Set(rows.filter((r, i) => !same(r, saved[i])).map((r) => r.memberId)), [rows, saved]);
  const totals = useMemo(
    () => ({
      lunch: rows.filter((r) => r.lunch).length,
      night: rows.filter((r) => r.night).length,
      guests: rows.reduce((s, r) => s + r.guestLunch + r.guestNight, 0),
      meals: rows.reduce((s, r) => s + dayMeals(r) + guestMeals(r), 0),
      rice: rows.reduce((s, r) => s + r.riceLunch + r.riceNight, 0),
    }),
    [rows],
  );
  const visible = rows.filter((r) => r.name.toLowerCase().includes(query.trim().toLowerCase()));

  function update(id: string, patch: Partial<MealRow>) {
    setRows((rs) => rs.map((r) => (r.memberId === id ? withRice(r, patch) : r)));
    setResult(undefined);
  }
  function setAll(patch: Partial<MealRow>) {
    setRows((rs) => rs.map((r) => withRice(r, patch)));
    setResult(undefined);
  }
  function allow(r: MealRow, kind: "meal" | "rice") {
    if (!r.hold) return;
    start(async () => {
      const res = await allowHeld(r.hold!.periodId, r.memberId, kind, true);
      setResult(res);
      if (res.ok) {
        const fix = (x: MealRow) => (x.memberId === r.memberId && x.hold ? { ...x, hold: { ...x.hold, [kind]: false } } : x);
        setRows((rs) => rs.map(fix));
        setSaved((rs) => rs.map(fix));
      }
    });
  }
  function save() {
    start(async () => {
      const res = await saveMeals({ date, rows });
      setResult(res);
      if (res.ok) setSaved(rows);
    });
  }

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label="দুপুরে খাবে" value={`${totals.lunch} জন`} />
        <Stat label="রাতে খাবে" value={`${totals.night} জন`} />
        <Stat label="গেস্ট" value={`${totals.guests} জন`} />
        <Stat label="আজকের চাল" value={`${potFmt(totals.rice)} পট`} />
        <Stat label="আজকের মোট মিল" value={fmt(totals.meals)} strong />
      </dl>

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 basis-52">
          <span className="sr-only">নাম খুঁজুন</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="নাম খুঁজুন"
            className="field pl-3"
          />
        </label>
        {editable && (
          <>
            <button type="button" onClick={() => setAll({ lunch: true })} className="chip">
              সবাই দুপুরে
            </button>
            <button type="button" onClick={() => setAll({ night: true })} className="chip">
              সবাই রাতে
            </button>
            <button type="button" onClick={() => setAll({ lunch: false, night: false, guestLunch: 0, guestNight: 0, riceLunch: 0, riceNight: 0 })} className="chip">
              সব মুছুন
            </button>
          </>
        )}
      </div>

      <ul className="overflow-hidden rounded-card border border-rule bg-sheet">
        <li aria-hidden className="hidden grid-cols-[1fr_7rem_7rem_9rem_9rem_3.5rem] items-center gap-3 border-b border-rule bg-paper px-4 py-2 text-sm text-muted md:grid">
          <span>নাম</span>
          <span className="text-center">দুপুর</span>
          <span className="text-center">রাত ও সকাল</span>
          <span className="text-center">গেস্ট (দুপুর)</span>
          <span className="text-center">গেস্ট (রাত)</span>
          <span className="text-right">মিল</span>
        </li>
        {visible.map((r) => {
          const dirty = changed.has(r.memberId);
          return (
            <li
              key={r.memberId}
              className={`grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 border-b border-rule px-4 py-3 last:border-0 md:grid-cols-[1fr_7rem_7rem_9rem_9rem_3.5rem] ${dirty ? "bg-highlight/40 shadow-[inset_3px_0_0_var(--color-margin)]" : ""}`}
            >
              <div className="flex items-center gap-3">
                <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink/10 font-bold text-ink">
                  {r.name.slice(0, 1)}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold">{r.name}</span>
                  {r.hold?.meal && (
                    <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-danger">
                      মিল বন্ধ — ৳{Math.round(r.hold.money)} বাকি
                      {editable && <button type="button" onClick={() => allow(r, "meal")} disabled={pending} className="rounded-full border border-danger/40 px-2 py-0.5 hover:bg-danger/10">চালু করুন</button>}
                    </span>
                  )}
                  {!r.hold?.meal && r.hold?.rice && (
                    <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-amber-800">
                      চাল বন্ধ — {potFmt(r.hold.rice_due)} পট বাকি
                      {editable && <button type="button" onClick={() => allow(r, "rice")} disabled={pending} className="rounded-full border border-amber-700/40 px-2 py-0.5 hover:bg-amber/10">চাল দিন</button>}
                    </span>
                  )}
                </span>
              </div>
              <span className="text-right font-bold tabular-nums text-ink md:order-last">{fmt(dayMeals(r) + guestMeals(r))}</span>

              <div className="col-span-2 grid grid-cols-2 gap-2 md:contents">
                <SlotToggle label="দুপুর" on={r.lunch} disabled={!editable} onChange={(v) => update(r.memberId, { lunch: v })} name={r.name} />
                <SlotToggle label="রাত" on={r.night} disabled={!editable} onChange={(v) => update(r.memberId, { night: v })} name={r.name} />
              </div>
              <div className="col-span-2 grid grid-cols-2 gap-2 md:contents">
                <Stepper label="গেস্ট দুপুর" value={r.guestLunch} disabled={!editable} onChange={(v) => update(r.memberId, { guestLunch: v })} name={r.name} />
                <Stepper label="গেস্ট রাত" value={r.guestNight} disabled={!editable} onChange={(v) => update(r.memberId, { guestNight: v })} name={r.name} />
              </div>
              <div className="col-span-2 rounded-lg bg-amber/5 p-2 md:order-last md:col-span-6">
                <p className="mb-1.5 text-sm font-semibold text-amber-800">চাল (পট)</p>
                <div className="grid grid-cols-2 gap-2 md:max-w-md">
                  <RiceStepper label="দুপুর" value={r.riceLunch} usual={r.lunch ? r.potLunch : 0} disabled={!editable} onChange={(v) => update(r.memberId, { riceLunch: v })} name={r.name} />
                  <RiceStepper label="রাত ও সকাল" value={r.riceNight} usual={r.night ? r.potNight : 0} disabled={!editable} onChange={(v) => update(r.memberId, { riceNight: v })} name={r.name} />
                </div>
              </div>
            </li>
          );
        })}
        {visible.length === 0 && <li className="px-4 py-8 text-center text-muted">এই নামে কেউ নেই।</li>}
      </ul>

      {editable && (
        <div className={`${changed.size > 0 || result ? "sticky bottom-16 z-10 shadow-lg md:bottom-4" : ""} flex items-center gap-3 rounded-card border border-rule bg-sheet/95 p-3 backdrop-blur`}>
          <button type="button" onClick={save} disabled={pending || changed.size === 0} className="btn-primary">
            {pending ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
          </button>
          {changed.size > 0 && (
            <button type="button" onClick={() => { setRows(saved); setResult(undefined); }} disabled={pending} className="text-sm text-ink underline underline-offset-4">
              বাতিল
            </button>
          )}
          <p role="status" className={`ml-auto text-sm ${result ? (result.ok ? "text-credit" : "text-due") : "text-muted"}`}>
            {result?.message ?? (changed.size > 0 ? `${changed.size} জনের পরিবর্তন সংরক্ষণ হয়নি` : "সব সংরক্ষিত")}
          </p>
        </div>
      )}
      <p className="text-sm text-muted">দুপুর = ½ মিল, রাত ও সকাল = ½ মিল, দিনে সর্বোচ্চ ১ মিল। প্রতি গেস্ট প্রতি বেলায় ½ মিল। মিল টিক দিলে চাল নিজে থেকে বসে (প্রত্যেকের নিজের পট — ‘চাল’ পাতা থেকে বদলানো যায়); কেউ বেশি-কম খেলে শুধু তার সংখ্যা বদলান।</p>
    </div>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`rounded-card border px-4 py-3 ${strong ? "border-ink bg-ink text-white" : "border-rule bg-sheet"}`}>
      <dt className={`text-sm ${strong ? "text-white/75" : "text-muted"}`}>{label}</dt>
      <dd className="display mt-1 text-3xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}

function SlotToggle(props: { label: string; on: boolean; disabled: boolean; onChange: (v: boolean) => void; name: string }) {
  return (
    <button
      type="button"
      aria-pressed={props.on}
      aria-label={`${props.name}: ${props.label} ${props.on ? "খেয়েছে" : "খায়নি"}`}
      disabled={props.disabled}
      onClick={() => props.onChange(!props.on)}
      className={`flex h-11 items-center justify-center gap-2 rounded-lg border text-sm font-semibold transition-colors disabled:cursor-default ${
        props.on ? "border-ink bg-ink text-white" : "border-rule bg-paper text-muted hover:border-ink/50"
      }`}
    >
      <span aria-hidden className={`flex size-5 items-center justify-center rounded-full border ${props.on ? "border-white bg-white text-ink" : "border-muted/50"}`}>
        {props.on ? "✓" : ""}
      </span>
      {props.label} {props.on ? "½" : ""}
    </button>
  );
}

function Stepper(props: { label: string; value: number; disabled: boolean; onChange: (v: number) => void; name: string }) {
  const set = (v: number) => props.onChange(Math.max(0, Math.min(20, v)));
  return (
    <div className={`flex h-11 items-center justify-between rounded-lg border px-1 ${props.value > 0 ? "border-margin/60 bg-margin/5" : "border-rule bg-paper"}`}>
      <button type="button" disabled={props.disabled || props.value === 0} onClick={() => set(props.value - 1)} aria-label={`${props.name}: ${props.label} কমান`} className="size-9 rounded-md text-lg font-bold text-ink hover:bg-ink/10 disabled:opacity-30">
        −
      </button>
      <label className="flex flex-col items-center leading-tight">
        <span className="text-[0.7rem] text-muted md:sr-only">{props.label}</span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={20}
          value={props.value}
          disabled={props.disabled}
          onChange={(e) => set(Number(e.target.value) || 0)}
          aria-label={`${props.name}: ${props.label}`}
          className="w-10 bg-transparent text-center font-bold tabular-nums text-ink outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        />
      </label>
      <button type="button" disabled={props.disabled || props.value >= 20} onClick={() => set(props.value + 1)} aria-label={`${props.name}: ${props.label} বাড়ান`} className="size-9 rounded-md text-lg font-bold text-ink hover:bg-ink/10 disabled:opacity-30">
        +
      </button>
    </div>
  );
}

function RiceStepper(props: { label: string; value: number; usual: number; disabled: boolean; onChange: (v: number) => void; name: string }) {
  const set = (v: number) => props.onChange(Math.max(0, Math.min(5, Math.round(v * 2) / 2)));
  const off = props.value !== props.usual;
  return (
    <div className={`flex h-11 items-center justify-between rounded-lg border px-1 ${off ? "border-amber/60 bg-amber/10" : "border-rule bg-paper"}`}>
      <button type="button" disabled={props.disabled || props.value <= 0} onClick={() => set(props.value - 0.5)} aria-label={`${props.name}: ${props.label} চাল কমান`} className="size-9 rounded-md text-lg font-bold text-ink hover:bg-ink/10 disabled:opacity-30">
        −
      </button>
      <span className="flex flex-col items-center leading-tight">
        <span className="text-[0.7rem] text-muted">{props.label}</span>
        <span className="font-bold tabular-nums text-ink" aria-live="polite">{potFmt(props.value)}</span>
      </span>
      <button type="button" disabled={props.disabled || props.value >= 5} onClick={() => set(props.value + 0.5)} aria-label={`${props.name}: ${props.label} চাল বাড়ান`} className="size-9 rounded-md text-lg font-bold text-ink hover:bg-ink/10 disabled:opacity-30">
        +
      </button>
    </div>
  );
}
