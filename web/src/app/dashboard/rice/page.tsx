import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Package, Scale, Wheat } from "lucide-react";
import { ActionForm, Submit } from "@/components/forms";
import { Loading } from "@/components/loading";
import { Card, Field, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { getPeriodSheet } from "@/lib/data/dashboard";
import { canWrite, getCurrentPeriod, getViewer } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { dateBn, monthBn, qty, todayBD } from "@/lib/format";
import { saveRiceCooked } from "./actions";
import { RiceSheet, type RiceRow } from "./rice-sheet";
import { RicePersonButton } from "./rice-person";

export const metadata: Metadata = { title: "চাল" };

function shift(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function RiceContent({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const [{ date: param }, viewer] = await Promise.all([searchParams, getViewer()]);
  const today = todayBD();
  const date = param && /^\d{4}-\d{2}-\d{2}$/.test(param) && param <= today ? param : today;
  const period = await getCurrentPeriod(date);

  const header = (
    <PageHeader title="চাল" subtitle={`${dateBn(date, true)} — চালের জমা, খরচ ও মজুত (পট হিসেবে)`}>
      <nav aria-label="তারিখ" className="flex items-center rounded-xl border border-line bg-surface p-1">
        <Link href={`?date=${shift(date, -1)}`} className="btn-ghost h-8 px-2" aria-label="আগের দিন"><ChevronLeft className="size-4" /></Link>
        <span className="px-2 text-sm font-semibold text-navy">{dateBn(date)}</span>
        {date < today ? (
          <Link href={`?date=${shift(date, 1)}`} className="btn-ghost h-8 px-2" aria-label="পরের দিন"><ChevronRight className="size-4" /></Link>
        ) : (
          <span className="h-8 w-8" />
        )}
      </nav>
    </PageHeader>
  );
  if (!period) return <div className="space-y-6">{header}<Notice>এই তারিখের মাস এখনো খোলা হয়নি।</Notice></div>;

  const supabase = await createClient();
  let rows: RiceRow[] = [];
  let cooked: number | null = null;
  const potsBy = new Map<string, { lunch: number; night: number }>();
  const holdBy = new Map<string, { rice_held: boolean }>();
  let riceLimit = 20;
  const usedBy = new Map<string, number>();
  const mealsBy = new Map<string, { meals: number; lunchDays: number; nightDays: number }>();
  if (supabase) {
    const [mem, rice, meals, p, holds, lim, ovs, monthMeals] = await Promise.all([
      supabase.from("members").select("id, full_name, rice_lunch_pots, rice_night_pots").eq("member_type", "boarder").eq("status", "active").order("display_order"),
      supabase.from("rice_entries").select("member_id, count").eq("entry_date", date),
      supabase.from("meal_entries").select("member_id, lunch, night").eq("meal_date", date),
      supabase.from("billing_periods").select("rice_used_pots").eq("id", period.id).single(),
      supabase.rpc("member_holds", { p_period: period.id }),
      supabase.from("mess_settings").select("rice_owed_limit").eq("id", 1).single(),
      supabase.from("rice_overrides").select("member_id, used_pots").eq("period_id", period.id),
      supabase.from("meal_entries").select("member_id, lunch, night").eq("period_id", period.id),
    ]);
    for (const r of monthMeals.data ?? []) {
      const m = mealsBy.get(r.member_id) ?? { meals: 0, lunchDays: 0, nightDays: 0 };
      m.meals += Number(r.lunch) + Number(r.night);
      if (Number(r.lunch) > 0) m.lunchDays++;
      if (Number(r.night) > 0) m.nightDays++;
      mealsBy.set(r.member_id, m);
    }
    for (const o of ovs.data ?? []) if (o.used_pots != null) usedBy.set(o.member_id, Number(o.used_pots));
    for (const h of holds.data ?? []) holdBy.set(h.member_id, h);
    riceLimit = Number(lim.data?.rice_owed_limit ?? 20);
    for (const x of mem.data ?? []) potsBy.set(x.id, { lunch: Number(x.rice_lunch_pots), night: Number(x.rice_night_pots) });
    const riceBy = new Map((rice.data ?? []).map((r) => [r.member_id, Number(r.count)]));
    const autoBy = new Map(
      (meals.data ?? []).map((r) => {
        const pp = potsBy.get(r.member_id) ?? { lunch: 1, night: 1 };
        return [r.member_id, (Number(r.lunch) > 0 ? pp.lunch : 0) + (Number(r.night) > 0 ? pp.night : 0)];
      }),
    );
    rows = (mem.data ?? []).map((x) => {
      const auto = autoBy.get(x.id) ?? 0;
      const typed = riceBy.has(x.id);
      return { memberId: x.id, name: x.full_name, count: typed ? riceBy.get(x.id)! : auto, auto, typed };
    });
    cooked = p.data?.rice_used_pots == null ? null : Number(p.data.rice_used_pots);
  }
  const sheet = await getPeriodSheet(period);
  const deposited = sheet.members.reduce((s, x) => s + x.riceOpening + x.riceDeposit, 0);
  const used = sheet.members.reduce((s, x) => s + x.riceUsed, 0);
  const writable = canWrite(viewer, period);

  return (
    <div className="space-y-6">
      {header}

      <StatGrid>
        <Stat label="মোট চাল জমা" value={`${qty(deposited)} পট`} icon={Package} hint={`${monthBn(period.month)} (আগের জের সহ)`} />
        <Stat label="মোট চাল খরচ" value={`${qty(used)} পট`} icon={Wheat} />
        <Stat label="মজুত" value={`${qty(deposited - used)} পট`} icon={Scale} tone={deposited - used < 0 ? "due" : "strong"} hint={deposited - used < 0 ? "জমার চেয়ে বেশি খরচ হয়েছে" : undefined} />
        <Stat label="প্রতি বেলায় চাল" value={`${sheet.ricePerCount.toFixed(2)} পট`} hint={cooked == null ? "মোট রান্না দেওয়া নেই, তাই ১ বেলা = ১ পট" : "মোট রান্না ÷ মোট বেলা"} />
      </StatGrid>

      <Card title="আজকের চাল" description="কে কত পট খেয়েছেন — মিল অনুযায়ী নিজে থেকে বসে, শুধু বেশি-কম হলে বদলান (½ দেওয়া যায়)">
        <RiceSheet key={date} date={date} initial={rows} editable={writable} />
        {!writable && <p className="mt-3 text-sm text-muted">চালের হিসাব লেখেন ম্যানেজার; আপনি দেখতে পারবেন।</p>}
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card title="সদস্যদের চালের হিসাব" description={`জমা ও আগের মাসের চাল ‘জমা’ পাতা থেকে, খরচ মিল থেকে নিজে থেকে হিসাব হয়, অথবা ✏️ দিয়ে মাসের মোট খরচ হাতে লিখুন। ${riceLimit} পটের বেশি বাকি হলে মিলে চাল বন্ধ।$`} flush>
          <div className="scroll-x">
            <table className="stack data-table min-w-[48rem] text-right tabular-nums">
              <thead><tr><th className="text-left">সদস্য</th><th className="text-right">পট (দুপুর/রাত)</th><th className="text-right">মিল</th><th className="text-right">আনুমানিক</th><th className="text-right">আগের</th><th className="text-right">জমা</th><th className="text-right">খরচ</th><th className="text-right">বাকি / জমা আছে</th>{writable && <th />}</tr></thead>
              <tbody>
                {sheet.members.map((x) => {
                  const pp = potsBy.get(x.id) ?? { lunch: 1, night: 1 };
                  const held = holdBy.get(x.id);
                  const mm = { ...(mealsBy.get(x.id) ?? { lunchDays: 0, nightDays: 0 }), meals: x.ownMeals };
                  return (
                  <tr key={x.id}>
                    <th scope="row" className="text-left font-semibold text-navy">
                      {x.name}
                      {held?.rice_held && <span className="ml-1.5 rounded-full bg-danger/10 px-2 py-0.5 text-xs font-semibold text-danger">চাল বন্ধ</span>}
                    </th>
                    <td data-label="পট (দুপুর/রাত)" className="text-muted">{qty(pp.lunch)} / {qty(pp.night)}</td>
                    <td data-label="মিল">{qty(mm.meals)}</td>
                    <td data-label="আনুমানিক" className="text-muted">{qty(Math.round(mm.meals * (pp.lunch + pp.night) * 2) / 2)}</td>
                    <td data-label="আগের" className={x.riceOpening < 0 ? "font-semibold text-danger" : ""}>{x.riceOpening < 0 ? `−${qty(-x.riceOpening)}` : qty(x.riceOpening)}</td>
                    <td data-label="জমা" className="text-emerald-600">{qty(x.riceDeposit)}</td>
                    <td data-label="খরচ">{qty(x.riceUsed)}{usedBy.has(x.id) && <span className="ml-1 text-xs text-muted">(হাতে)</span>}</td>
                    <td data-label="বাকি / জমা আছে" className={`font-bold ${x.riceClosing < 0 ? "text-danger" : "text-emerald-600"}`}>
                      {x.riceClosing < 0 ? `−${qty(-x.riceClosing)} (জমা দিতে হবে)` : `${qty(x.riceClosing)} জমা আছে`}
                    </td>
                    {writable && <td className="text-right"><RicePersonButton person={{ memberId: x.id, name: x.name, lunch: pp.lunch, night: pp.night, periodId: period.id, used: usedBy.get(x.id) ?? null, ...mm, opening: x.riceOpening, deposit: x.riceDeposit }} /></td>}
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {writable && (
          <Card title="মাসে মোট রান্না করা চাল" description="ঐচ্ছিক — দিলে আসল চাল সবার বেলা অনুযায়ী ভাগ হবে">
            <ActionForm action={saveRiceCooked} keep className="space-y-3">
              <input type="hidden" name="period_id" value={period.id} />
              <Field label="মোট চাল (পট)">
                <input type="number" name="rice_used_pots" min={0} step="0.5" defaultValue={cooked ?? ""} className="field" placeholder="খালি রাখলে ১ বেলা = ১ পট" />
              </Field>
              <Submit>সংরক্ষণ করুন</Submit>
            </ActionForm>
          </Card>
        )}
      </div>
    </div>
  );
}

export default function RicePage(props: Parameters<typeof RiceContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <RiceContent {...props} />
    </Suspense>
  );
}
