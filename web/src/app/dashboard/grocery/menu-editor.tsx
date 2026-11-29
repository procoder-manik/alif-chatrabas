"use client";

import { useMemo, useState, useTransition } from "react";
import { CalendarCheck, Plus, Save, Trash2 } from "lucide-react";
import { applyMenuToMonth } from "../market/actions";
import { saveMenuDay } from "./actions";

export type MenuRow = { slot: string; groceryItemId: number; qty: number | null; unit: string | null; amount: number };
type EditRow = { key: string; slot: string; groceryItemId: string; qty: string; unit: string; amount: string };

const DAYS: { no: number; label: string; hint: string }[] = [
  { no: 0, label: "প্রতিদিন", hint: "লবণ, মরিচ, তেলের মতো জিনিস — প্রতিটি দিনের বাজারে যোগ হয়" },
  ...[1, 2, 3, 4, 5, 6, 7].map((n) => ({ no: n, label: `দিন ${"০১২৩৪৫৬৭"[n]}`, hint: "এই ৭ দিন প্রতি সপ্তাহে এলোমেলো ক্রমে ঘুরে আসে" })),
  { no: 8, label: "ফিক্সড মিল", hint: "মাসের ফিক্সড মিলের দিন (১৪ তারিখ) — এদিন সাপ্তাহিক মেনুর বদলে এটা" },
];
const SLOTS: Record<string, string> = { daily: "প্রতিদিন", lunch: "দুপুর", night: "রাত", breakfast: "পরদিন সকাল" };
const money = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export function MenuEditor({
  menu,
  items,
  canEdit,
  periodId,
}: {
  menu: Record<number, MenuRow[]>;
  items: { id: number; name: string }[];
  canEdit: boolean;
  periodId: string | null;
}) {
  const [day, setDay] = useState(1);
  const toEdit = (no: number): EditRow[] =>
    (menu[no] ?? []).map((r, i) => ({
      key: `${no}-${i}`, slot: r.slot, groceryItemId: String(r.groceryItemId),
      qty: r.qty == null ? "" : String(r.qty), unit: r.unit ?? "", amount: String(r.amount),
    }));
  const [rows, setRows] = useState<EditRow[]>(() => toEdit(1));
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const [pending, start] = useTransition();
  const names = useMemo(() => new Map(items.map((i) => [String(i.id), i.name])), [items]);
  const total = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const info = DAYS.find((d) => d.no === day)!;

  function pick(no: number) {
    if (dirty && !window.confirm("সংরক্ষণ না করা বদল হারিয়ে যাবে। অন্য দিনে যাবেন?")) return;
    setDay(no);
    setRows(toEdit(no));
    setDirty(false);
    setMsg(undefined);
  }
  const edit = (key: string, field: keyof EditRow, value: string) => {
    setDirty(true);
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  };
  const add = () => {
    setDirty(true);
    setRows((rs) => [...rs, { key: `n-${Date.now()}`, slot: day === 0 ? "daily" : "lunch", groceryItemId: String(items[0]?.id ?? ""), qty: "", unit: "", amount: "" }]);
  };
  const save = () =>
    start(async () => {
      const r = await saveMenuDay(
        day,
        rows.map((x) => ({
          slot: (day === 0 ? "daily" : x.slot) as "daily" | "breakfast" | "lunch" | "night",
          groceryItemId: Number(x.groceryItemId),
          qty: x.qty.trim() === "" ? null : Number(x.qty),
          unit: x.unit.trim() || null,
          amount: Number(x.amount) || 0,
        })),
      );
      setMsg({ ok: !r.error, text: r.error ?? r.message ?? "" });
      if (!r.error) setDirty(false);
    });
  const apply = () =>
    start(async () => {
      if (!periodId) return setMsg({ ok: false, text: "এ মাস এখনো খোলা হয়নি।" });
      const r = await applyMenuToMonth(periodId);
      setMsg({ ok: !r.error, text: r.error ?? r.message ?? "" });
    });

  const bySlot = (slot: string) => rows.filter((r) => (day === 0 ? true : r.slot === slot));

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="মেনুর দিন" className="scroll-x -mx-1 flex gap-2 px-1 pb-1">
        {DAYS.map((d) => (
          <button
            key={d.no}
            type="button"
            role="tab"
            aria-selected={day === d.no}
            onClick={() => pick(d.no)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
              day === d.no ? "bg-[linear-gradient(135deg,#2563eb,#0ea5e9)] text-white" : "border border-line bg-surface text-ink-soft hover:text-brand-600"
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted">{info.hint}</p>

      {(day === 0 ? ["daily"] : ["lunch", "night", "breakfast"]).map((slot) => (
        <div key={slot} className="rounded-2xl bg-canvas/70 p-3">
          {day !== 0 && <p className="mb-2 text-sm font-bold text-navy">{SLOTS[slot]}</p>}
          <ul className="space-y-2">
            {bySlot(slot).map((r) =>
              canEdit ? (
                <li key={r.key} className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_6rem_6rem_6rem_6rem_auto]">
                  <select value={r.groceryItemId} onChange={(e) => edit(r.key, "groceryItemId", e.target.value)} className="field col-span-2 sm:col-span-1" aria-label="আইটেম">
                    {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                  </select>
                  {day !== 0 ? (
                    <select value={r.slot} onChange={(e) => edit(r.key, "slot", e.target.value)} className="field" aria-label="বেলা">
                      <option value="lunch">দুপুর</option><option value="night">রাত</option><option value="breakfast">পরদিন সকাল</option>
                    </select>
                  ) : <span className="hidden sm:block" />}
                  <input value={r.qty} onChange={(e) => edit(r.key, "qty", e.target.value)} inputMode="decimal" placeholder="পরিমাণ" className="field" aria-label="পরিমাণ" />
                  <input value={r.unit} onChange={(e) => edit(r.key, "unit", e.target.value)} placeholder="একক" className="field" aria-label="একক" />
                  <input value={r.amount} onChange={(e) => edit(r.key, "amount", e.target.value)} inputMode="decimal" placeholder="৳ টাকা" className="field" aria-label="আনুমানিক টাকা" />
                  <button type="button" onClick={() => (setDirty(true), setRows((rs) => rs.filter((x) => x.key !== r.key)))} className="btn-ghost h-10 px-2 text-muted hover:text-danger" aria-label="মুছুন">
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ) : (
                <li key={r.key} className="flex justify-between gap-3 text-sm">
                  <span className="font-medium text-navy">{names.get(r.groceryItemId)}</span>
                  <span className="text-slate">{r.qty ? `${r.qty} ${r.unit}` : ""} {Number(r.amount) ? `· ${money(Number(r.amount))}` : ""}</span>
                </li>
              ),
            )}
            {bySlot(slot).length === 0 && <li className="text-sm text-muted">কিছু নেই</li>}
          </ul>
        </div>
      ))}

      <p className="text-sm text-slate">এই দিনের আনুমানিক খরচ: <b className="text-navy">{money(total)}</b></p>

      {canEdit && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={add} className="chip"><Plus className="size-4" /> আইটেম যোগ করুন</button>
          <button type="button" onClick={save} disabled={pending || !dirty} className="btn-primary">
            {pending ? <span className="spinner" aria-hidden /> : <Save className="size-4" />} সংরক্ষণ করুন
          </button>
          <button type="button" onClick={apply} disabled={pending || dirty} className="btn-outline" title="যেসব বাজারে এখনো কিছু কেনা হয়নি, সেগুলোর তালিকা নতুন মেনু থেকে আবার বসবে">
            <CalendarCheck className="size-4" /> এ মাসের বাজারে প্রয়োগ করুন
          </button>
        </div>
      )}
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-700" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}
