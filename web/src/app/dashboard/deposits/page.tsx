import { Suspense } from "react";
import type { Metadata } from "next";
import { Loading } from "@/components/loading";
import { Card, MonthNav, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { DEMO_MEMBERS, getPeriodSheet } from "@/lib/data/dashboard";
import { MemberDepositsButton, type MemberDepositInfo } from "./member-deposits";
import { canWrite, getViewer, resolveMonth } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { dateBn, monthBn, qty, taka, todayBD } from "@/lib/format";
import { PrintActions } from "@/components/print-actions";
import { PrintSheet } from "@/components/print-sheet";

export const metadata: Metadata = { title: "জমা" };

type Method = "cash" | "bkash" | "nagad" | "rocket" | "bank" | "other";

type Row = {
  id: string; date: string; member: string; amount: number; rice: number; method: Method;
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
        <Card title="সদস্যদের জমা" description={writable ? "নামের পাশে ‘জমা’ চাপুন — সেখানে তারিখ অনুযায়ী সব জমা, নতুন জমা যোগ, বদল ও মুছে ফেলা" : "কে কত টাকা ও চাল জমা দিয়েছেন"} flush>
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

      {live.length > 0 && <PrintActions target="deposits" fileName={`joma-${year}-${String(month).padStart(2, "0")}`} />}
      {/* paper / PDF only: every deposit by date */}
      <PrintSheet id="deposits" title="জমার তালিকা" subtitle={`${monthBn(month)} ${year}`} className="print-only">
        <table className="print-table">
          <thead>
            <tr><th>তারিখ</th><th>সদস্য</th><th className="num">টাকা</th><th className="num">চাল</th></tr>
          </thead>
          <tbody>
            {[...live].sort((x, y) => x.date.localeCompare(y.date)).map((r) => (
              <tr key={r.id}>
                <td>{dateBn(r.date)}</td>
                <td>{r.member}</td>
                <td className="num">{r.amount ? taka(r.amount) : ""}</td>
                <td className="num">{r.rice ? `${qty(r.rice)} পট` : ""}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><th colSpan={2} className="num">মোট</th><td className="num">{taka(total)}</td><td className="num">{qty(rice)} পট</td></tr>
          </tfoot>
        </table>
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
