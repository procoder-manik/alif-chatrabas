import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, BadgeCheck, Banknote, Wallet } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { ActionForm, Submit } from "@/components/forms";
import { Loading } from "@/components/loading";
import { Badge, Card, Empty, Field, MonthNav, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { getViewer, isTop, resolveMonth } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { dateBn, monthBn, taka, todayBD } from "@/lib/format";
import { addHandover, verifyHandover } from "./actions";

export const metadata: Metadata = { title: "অনলাইন হিসাব" };

type Line = { date: string; kind: "in" | "out"; label: string; detail: string; amount: number };

async function CashbookContent({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ m }, viewer] = await Promise.all([searchParams, getViewer()]);
  const { period, year, month } = await resolveMonth(m);
  const header = (
    <PageHeader title="অনলাইন হিসাব" subtitle={`${monthBn(month)} ${year} — ম্যানেজারের হাতে কত টাকা এল, কত গেল, কত আছে`}>
      <MonthNav year={year} month={month} basePath="/dashboard/cashbook" />
    </PageHeader>
  );
  const supabase = await createClient();
  if (!supabase || viewer.demo) return <div className="space-y-6">{header}<Notice>ডেমো মোড — ডাটাবেস যুক্ত হলে দেখাবে।</Notice></div>;
  if (!period) return <div className="space-y-6">{header}<Notice>এই মাস এখনো খোলা হয়নি।</Notice></div>;

  const [dep, mkt, exp, hand, mem, bp] = await Promise.all([
    supabase.from("deposits").select("deposited_on, amount, members!deposits_member_id_fkey(full_name)").eq("period_id", period.id).is("voided_at", null),
    supabase.from("market_days").select("market_date, actual_amount, status").eq("period_id", period.id).in("status", ["done", "approved"]).is("deleted_at", null),
    supabase.from("shared_expenses").select("paid_on, expense_date, amount, description, expense_categories(name_bn)").eq("period_id", period.id).eq("status", "paid").is("voided_at", null),
    supabase.from("cash_handovers").select("id, handover_date, system_balance, handed_amount, difference, note, verified_at, from:members!cash_handovers_from_member_id_fkey(full_name), to:members!cash_handovers_to_member_id_fkey(full_name)").order("handover_date", { ascending: false }).limit(20),
    supabase.from("members").select("id, full_name").eq("member_type", "boarder").eq("status", "active").order("display_order"),
    supabase.from("billing_periods").select("meal_manager_id").eq("id", period.id).single(),
  ]);

  const lines: Line[] = [
    ...(dep.data ?? []).map((d) => ({ date: d.deposited_on, kind: "in" as const, label: "জমা", detail: (d.members as unknown as { full_name: string } | null)?.full_name ?? "", amount: Number(d.amount) })),
    ...(mkt.data ?? []).map((d) => ({ date: d.market_date, kind: "out" as const, label: "বাজার", detail: "", amount: Number(d.actual_amount ?? 0) })),
    ...(exp.data ?? []).map((e) => ({
      date: e.paid_on ?? e.expense_date, kind: "out" as const,
      label: (e.expense_categories as unknown as { name_bn: string } | null)?.name_bn ?? "খরচ", detail: e.description ?? "", amount: Number(e.amount),
    })),
  ].sort((a, b) => a.date.localeCompare(b.date) || (a.kind === "in" ? -1 : 1));
  const withBalance = lines.reduce<(Line & { balance: number })[]>((acc, l) => {
    const prev = acc.at(-1)?.balance ?? 0;
    acc.push({ ...l, balance: prev + (l.kind === "in" ? l.amount : -l.amount) });
    return acc;
  }, []);
  const totalIn = lines.filter((l) => l.kind === "in").reduce((s, l) => s + l.amount, 0);
  const totalOut = lines.filter((l) => l.kind === "out").reduce((s, l) => s + l.amount, 0);
  const cash = totalIn - totalOut;
  const canWrite = isTop(viewer) || viewer.roles.includes("meal_manager");
  const mealManager = bp.data?.meal_manager_id ?? viewer.memberId;

  return (
    <div className="space-y-6">
      {header}
      <StatGrid>
        <Stat label="এ মাসে এসেছে" value={taka(totalIn)} icon={ArrowDownLeft} tone="green" hint={`${(dep.data ?? []).length}টি জমা`} />
        <Stat label="এ মাসে গেছে" value={taka(totalOut)} icon={ArrowUpRight} tone="indigo" hint="বাজার + পরিশোধিত খরচ" />
        <Stat label="হাতে আছে" value={taka(cash)} icon={Wallet} tone={cash < 0 ? "due" : "strong"} hint={cash < 0 ? "জমার চেয়ে খরচ বেশি" : "হিসাব অনুযায়ী"} />
        <Stat label="হস্তান্তর" value={`${(hand.data ?? []).length}টি`} icon={ArrowLeftRight} hint="সর্বশেষ ২০টি নিচে" />
      </StatGrid>

      <Card title="ক্যাশবুক" description="তারিখ অনুযায়ী প্রতিটি টাকা আসা-যাওয়া ও চলতি ব্যালেন্স" flush>
        {withBalance.length ? (
          <div className="scroll-x">
            <table className="stack data-table min-w-[40rem]">
              <thead><tr><th>তারিখ</th><th>বিবরণ</th><th className="text-right">এসেছে</th><th className="text-right">গেছে</th><th className="text-right">হাতে</th></tr></thead>
              <tbody>
                {withBalance.map((l, i) => (
                  <tr key={i}>
                    <td data-label="তারিখ" className="whitespace-nowrap">{dateBn(l.date)}</td>
                    <td data-label="বিবরণ"><span className="font-semibold text-navy">{l.label}</span>{l.detail && <span className="text-muted"> — {l.detail}</span>}</td>
                    <td data-label="এসেছে" className="text-right tabular-nums text-emerald-600">{l.kind === "in" ? taka(l.amount) : ""}</td>
                    <td data-label="গেছে" className="text-right tabular-nums text-danger">{l.kind === "out" ? taka(l.amount) : ""}</td>
                    <td data-label="হাতে" className={`text-right font-semibold tabular-nums ${l.balance < 0 ? "text-danger" : "text-navy"}`}>{taka(l.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty icon={Banknote} title="এ মাসে এখনো কোনো লেনদেন নেই" /></div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card title="টাকা হস্তান্তর" description="মাস শেষে বা দায়িত্ব বদলের সময় হাতের টাকা কে কাকে দিলেন" flush>
          {hand.data?.length ? (
            <ul className="divide-y divide-line">
              {hand.data.map((h) => {
                const diff = Number(h.difference ?? Number(h.handed_amount) - Number(h.system_balance));
                return (
                  <li key={h.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-navy">
                        {(h.from as unknown as { full_name: string } | null)?.full_name} → {(h.to as unknown as { full_name: string } | null)?.full_name}
                      </span>
                      <span className="block text-xs text-muted">
                        {dateBn(h.handover_date)} · হিসাবে {taka(Number(h.system_balance))}{h.note && ` · ${h.note}`}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block font-bold tabular-nums text-ink">{taka(Number(h.handed_amount))}</span>
                      {diff !== 0 && <span className={`block text-xs ${diff < 0 ? "text-danger" : "text-emerald-600"}`}>{diff < 0 ? `${taka(-diff)} কম` : `${taka(diff)} বেশি`}</span>}
                    </span>
                    {h.verified_at ? (
                      <Badge tone="ok"><BadgeCheck className="mr-1 inline size-3" />যাচাই হয়েছে</Badge>
                    ) : isTop(viewer) ? (
                      <ActionButton run={verifyHandover.bind(null, h.id)} className="btn-outline h-8 px-3 text-xs"><BadgeCheck className="size-3.5" /> যাচাই</ActionButton>
                    ) : (
                      <Badge tone="warn">যাচাই বাকি</Badge>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="p-5"><Empty icon={ArrowLeftRight} title="এখনো কোনো হস্তান্তর নেই" /></div>
          )}
        </Card>

        {canWrite && (
          <Card title="হস্তান্তর লিখুন">
            <ActionForm action={addHandover} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="যিনি দিচ্ছেন">
                  <select name="from_member_id" defaultValue={isTop(viewer) ? mealManager : viewer.memberId} className="field">
                    {(mem.data ?? []).map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)}
                  </select>
                </Field>
                <Field label="যিনি নিচ্ছেন">
                  <select name="to_member_id" defaultValue="" required className="field">
                    <option value="" disabled>বেছে নিন</option>
                    {(mem.data ?? []).map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)}
                  </select>
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="হিসাবে থাকার কথা">
                  <input name="system_balance" type="number" step="any" defaultValue={Math.round(cash)} className="field" />
                </Field>
                <Field label="হাতে দিলেন">
                  <input name="handed_amount" type="number" step="any" min={0} required className="field" />
                </Field>
              </div>
              <Field label="তারিখ">
                <input name="handover_date" type="date" defaultValue={todayBD()} max={todayBD()} className="field" />
              </Field>
              <Field label="নোট (ঐচ্ছিক)">
                <input name="note" maxLength={300} className="field" placeholder="যেমন: নভেম্বরের হিসাব বুঝিয়ে দিলাম" />
              </Field>
              <Submit><ArrowLeftRight className="size-4" /> লিখুন</Submit>
            </ActionForm>
          </Card>
        )}
      </div>
    </div>
  );
}

export default function CashbookPage(props: Parameters<typeof CashbookContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <CashbookContent {...props} />
    </Suspense>
  );
}
