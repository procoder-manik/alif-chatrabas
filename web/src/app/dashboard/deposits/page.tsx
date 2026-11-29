import { Suspense } from "react";
import type { Metadata } from "next";
import { ActionForm, Submit, VoidButton } from "@/components/forms";
import { Loading } from "@/components/loading";
import { EditDepositButton } from "./edit-deposit";
import { Badge, Card, Empty, Field, MonthNav, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { DEMO_MEMBERS, getPeriodSheet } from "@/lib/data/dashboard";
import { MemberDepositsButton, type MemberDepositInfo } from "./member-deposits";
import { canWrite, getViewer, resolveMonth } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { dateBn, monthBn, qty, taka, todayBD } from "@/lib/format";
import { addDeposit, voidDeposit } from "./actions";
import { PrintActions } from "@/components/print-actions";
import { PrintSheet } from "@/components/print-sheet";

export const metadata: Metadata = { title: "জমা" };

const METHODS = { cash: "ক্যাশ", bkash: "বিকাশ", nagad: "নগদ", rocket: "রকেট", bank: "ব্যাংক", other: "অন্যান্য" } as const;

type Row = {
  id: string; date: string; member: string; amount: number; rice: number; method: keyof typeof METHODS;
  receiver: string | null; note: string | null; voided: boolean; voidReason: string | null;
  memberId: string; txnRef: string | null;
};

async function DepositsContent({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ m }, viewer] = await Promise.all([searchParams, getViewer()]);
  const { period, year, month } = await resolveMonth(m);
  const supabase = await createClient();

  let members = DEMO_MEMBERS.map((d) => ({ id: d.id, name: d.name }));
  let rows: Row[] = [];
  if (supabase && period) {
    const [mem, dep] = await Promise.all([
      supabase.from("members").select("id, full_name").eq("member_type", "boarder").eq("status", "active").order("display_order"),
      supabase
        .from("deposits")
        .select("id, member_id, deposited_on, amount, rice_pots, method, note, txn_ref, voided_at, void_reason, member:members!deposits_member_id_fkey(full_name), receiver:members!deposits_received_by_fkey(full_name)")
        .eq("period_id", period.id)
        .order("deposited_on", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);
    members = (mem.data ?? []).map((x) => ({ id: x.id, name: x.full_name }));
    rows = (dep.data ?? []).map((d) => ({
      id: d.id, date: d.deposited_on, amount: Number(d.amount), rice: Number(d.rice_pots), method: d.method,
      member: (d.member as unknown as { full_name: string } | null)?.full_name ?? "",
      receiver: (d.receiver as unknown as { full_name: string } | null)?.full_name ?? null,
      note: d.note, voided: d.voided_at != null, voidReason: d.void_reason, memberId: d.member_id, txnRef: d.txn_ref,
    }));
  }

  const live = rows.filter((r) => !r.voided);
  const total = live.reduce((s, r) => s + r.amount, 0);
  const rice = live.reduce((s, r) => s + r.rice, 0);
  const payers = new Set(live.map((r) => r.member)).size;
  const writable = canWrite(viewer, period) || viewer.demo;
  const today = todayBD();

  // per person: money deposits, last month's rice, rice deposits and use (from the month calculation)
  const sheet = period ? await getPeriodSheet(period) : null;
  const typedOpening = new Set<string>();
  if (supabase && period) {
    const { data: ov } = await supabase.from("rice_overrides").select("member_id, opening_pots").eq("period_id", period.id);
    for (const o of ov ?? []) if (o.opening_pots != null) typedOpening.add(o.member_id);
  }
  const people: (MemberDepositInfo & { money: number; times: number; riceIn: number; riceLeft: number })[] = (sheet?.members ?? []).map((x) => {
    const mine = live.filter((r) => r.memberId === x.id);
    return {
      memberId: x.id, name: x.name,
      entries: mine.map((r) => ({ id: r.id, date: r.date, amount: r.amount, rice: r.rice })),
      riceOpening: x.riceOpening, riceOpeningTyped: typedOpening.has(x.id), riceUsed: x.riceUsed,
      money: mine.reduce((t, r) => t + r.amount, 0), times: mine.filter((r) => r.amount > 0).length,
      riceIn: x.riceDeposit, riceLeft: x.riceClosing,
    };
  });

  return (
    <main className="space-y-6">
      <PageHeader title="জমা" subtitle="কে কবে কত টাকা ও চাল জমা দিল">
        <MonthNav year={year} month={month} basePath="/dashboard/deposits" />
      </PageHeader>

      {!period && <Notice>এই মাস এখনো খোলা হয়নি।</Notice>}

      <StatGrid>
        <Stat label="মোট টাকা জমা" value={taka(total)} tone="strong" />
        <Stat label="মোট চাল জমা" value={`${qty(rice)} পট`} />
        <Stat label="জমা দিয়েছেন" value={`${payers} জন`} />
        <Stat label="এখনো দেননি" value={`${Math.max(members.length - payers, 0)} জন`} tone={members.length - payers > 0 ? "due" : "plain"} />
      </StatGrid>

      {period && people.length > 0 && (
        <Card title="সদস্যভিত্তিক জমা" description={writable ? "নামের পাশে ‘জমা’ চেপে কয়বারে কত টাকা, আগের মাসের চাল ও এ মাসের চাল লিখুন বা বদলান" : "কে কত টাকা ও চাল জমা দিয়েছেন"} flush>
          <div className="scroll-x">
            <table className="stack data-table min-w-[46rem] text-right tabular-nums">
              <thead>
                <tr>
                  <th className="text-left">সদস্য</th><th className="text-right">টাকা জমা</th>
                  <th className="text-right">আগের চাল</th><th className="text-right">এ মাসে চাল</th><th className="text-right">চাল খরচ</th>
                  <th className="text-right">চাল বাকি / জমা</th>{writable && <th />}
                </tr>
              </thead>
              <tbody>
                {people.map((x) => (
                  <tr key={x.memberId}>
                    <th scope="row" className="text-left font-semibold text-navy">{x.name}</th>
                    <td data-label="টাকা জমা">
                      <span className="font-semibold text-emerald-700">{taka(x.money)}</span>
                      {x.times > 0 && <span className="block text-xs text-muted">{x.times} বারে</span>}
                    </td>
                    <td data-label="আগের চাল" className={x.riceOpening < 0 ? "text-danger" : ""}>
                      {x.riceOpening === 0 ? "—" : `${qty(Math.abs(x.riceOpening))} ${x.riceOpening < 0 ? "বকেয়া" : "জমা"}`}
                    </td>
                    <td data-label="এ মাসে চাল">{x.riceIn ? `${qty(x.riceIn)} পট` : "—"}</td>
                    <td data-label="চাল খরচ">{qty(x.riceUsed)}</td>
                    <td data-label="চাল বাকি / জমা" className={`font-bold ${x.riceLeft < 0 ? "text-danger" : "text-emerald-700"}`}>
                      {qty(Math.abs(x.riceLeft))} {x.riceLeft < 0 ? "বাকি" : "জমা আছে"}
                    </td>
                    {writable && (
                      <td className="text-right">
                        <MemberDepositsButton info={x} periodId={period.id} today={today >= period.startsOn && today <= period.endsOn ? today : period.startsOn} min={period.startsOn} max={period.endsOn} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {writable && period && (
        <Card title="নতুন জমা" description="একজনের একটি জমা দ্রুত লিখতে — কয়েকবারের জমা একসঙ্গে দেখতে ও বদলাতে উপরের ‘জমা’ বাটন">
          <ActionForm action={addDeposit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="সদস্য">
              <select name="member_id" required className="field" defaultValue="">
                <option value="" disabled>বাছাই করুন</option>
                {members.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </Field>
            <Field label="তারিখ">
              <input type="date" name="deposited_on" required defaultValue={today} min={period.startsOn} max={period.endsOn} className="field" />
            </Field>
            <Field label="টাকা (৳)">
              <input type="number" name="amount" min={0} step="1" inputMode="numeric" placeholder="০" className="field" />
            </Field>
            <Field label="চাল (পট)">
              <input type="number" name="rice_pots" min={0} step="0.5" inputMode="decimal" placeholder="০" className="field" />
            </Field>
            <Field label="মাধ্যম">
              <select name="method" className="field" defaultValue="cash">
                {Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="ট্রানজেকশন আইডি (ঐচ্ছিক)">
              <input name="txn_ref" className="field" />
            </Field>
            <Field label="মন্তব্য (ঐচ্ছিক)">
              <input name="note" className="field" />
            </Field>
            <div className="flex items-end">
              <Submit>জমা সংরক্ষণ করুন</Submit>
            </div>
          </ActionForm>
        </Card>
      )}

      <PrintActions target="deposits" fileName={`joma-${year}-${String(month).padStart(2, "0")}`} />
      <PrintSheet id="deposits" title="জমার তালিকা" subtitle={`${monthBn(month)} ${year}`}>
      <Card title="এই মাসের জমা">
        {rows.length === 0 ? (
          <Empty>এই মাসে এখনো কোনো জমা লেখা হয়নি।</Empty>
        ) : (
          <div className="-m-4 scroll-x">
            <table className="stack w-full min-w-[44rem] text-left">
              <thead className="border-b border-rule bg-paper text-sm text-muted">
                <tr>
                  {["তারিখ", "সদস্য", "টাকা", "চাল", "মাধ্যম", "গ্রহণকারী", ""].map((h) => (
                    <th key={h} scope="col" className="px-4 py-2 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={`border-b border-rule last:border-0 ${r.voided ? "text-muted line-through" : ""}`}>
                    <td data-label="তারিখ" className="whitespace-nowrap px-4 py-3">{dateBn(r.date)}</td>
                    <th data-label="সদস্য" scope="row" className="px-4 py-3 font-semibold">{r.member}</th>
                    <td data-label="টাকা" className="px-4 py-3 font-semibold tabular-nums">{r.amount ? taka(r.amount) : "—"}</td>
                    <td data-label="চাল" className="px-4 py-3 tabular-nums">{r.rice ? `${qty(r.rice)} পট` : "—"}</td>
                    <td data-label="মাধ্যম" className="px-4 py-3"><Badge tone="ink">{METHODS[r.method]}</Badge></td>
                    <td data-label="গ্রহণকারী" className="px-4 py-3 text-sm text-muted">{r.receiver ?? "—"}</td>
                    <td className="px-4 py-3 text-right no-underline">
                      {r.voided ? (
                        <span className="text-xs" title={r.voidReason ?? ""}>বাতিল: {r.voidReason}</span>
                      ) : (
                        writable && (
                          <span className="inline-flex items-center gap-1">
                            {period && (
                              <EditDepositButton
                                row={{ id: r.id, memberId: r.memberId, date: r.date, amount: r.amount, rice: r.rice, method: r.method, txnRef: r.txnRef, note: r.note }}
                                members={members}
                                min={period.startsOn}
                                max={period.endsOn}
                              />
                            )}
                            <VoidButton action={voidDeposit} id={r.id} />
                          </span>
                        )
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      </PrintSheet>
    </main>
  );
}

export default function DepositsPage(props: Parameters<typeof DepositsContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <DepositsContent {...props} />
    </Suspense>
  );
}
