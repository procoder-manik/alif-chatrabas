import { Suspense } from "react";
import type { Metadata } from "next";
import { Download, Gavel, Scale, ShoppingBasket, Wallet } from "lucide-react";
import { Loading } from "@/components/loading";
import { PrintActions } from "@/components/print-actions";
import { PrintSheet } from "@/components/print-sheet";
import { Badge, Card, Empty, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { getPeriodSheet } from "@/lib/data/dashboard";
import { getViewer, isManager, type Period } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { monthBn, qty, taka } from "@/lib/format";

export const metadata: Metadata = { title: "রিপোর্ট" };

async function ReportsContent() {
  const viewer = await getViewer();
  if (!isManager(viewer)) return <div className="space-y-6"><PageHeader title="রিপোর্ট" /><Notice>রিপোর্ট শুধু ম্যানেজারদের জন্য। সবার জন্য খোলা হিসাব ওয়েবসাইটের ‘খরচের হিসাব’ পাতায় আছে।</Notice></div>;
  const supabase = await createClient();
  if (!supabase || viewer.demo) return <div className="space-y-6"><PageHeader title="রিপোর্ট" /><Notice>ডেমো মোড — ডাটাবেস যুক্ত হলে দেখাবে।</Notice></div>;

  const { data: periods } = await supabase
    .from("billing_periods")
    .select("id, year, month, status, starts_on, ends_on")
    .order("year", { ascending: false })
    .order("month", { ascending: false })
    .limit(12);
  const list = periods ?? [];
  const ids = list.map((p) => p.id);
  const [sheets, dep, fin] = await Promise.all([
    Promise.all(list.map((p) => getPeriodSheet({ id: p.id, year: p.year, month: p.month, status: p.status, startsOn: p.starts_on!, endsOn: p.ends_on! } as Period))),
    ids.length ? supabase.from("deposits").select("period_id, amount").in("period_id", ids).is("voided_at", null) : Promise.resolve({ data: [] }),
    ids.length ? supabase.from("fines").select("period_id, amount").in("period_id", ids).is("voided_at", null) : Promise.resolve({ data: [] }),
  ]);
  const sumBy = (rows: { period_id: string; amount: number }[] | null) => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) m.set(r.period_id, (m.get(r.period_id) ?? 0) + Number(r.amount));
    return m;
  };
  const depBy = sumBy(dep.data as never);
  const finBy = sumBy(fin.data as never);
  const rows = list.map((p, i) => {
    const s = sheets[i];
    return {
      p, s,
      deposits: depBy.get(p.id) ?? 0,
      fines: finBy.get(p.id) ?? 0,
      owing: s.members.filter((x) => x.closing < 0),
    };
  });
  const yearTotal = rows.reduce((t, r) => t + r.s.totalMarket + r.s.totalExtra, 0);
  const avgRate = rows.filter((r) => r.s.mealRate > 0);
  const latest = rows[0];

  return (
    <div className="space-y-6">
      <PageHeader title="রিপোর্ট" subtitle="শেষ ১২ মাসের মাসিক হিসাব এক জায়গায় — CSV নামান বা প্রিন্ট করুন">
        <PrintActions target="reports" fileName="masik-report" />
      </PageHeader>

      <StatGrid>
        <Stat label="১২ মাসের মোট খরচ" value={taka(yearTotal)} icon={Wallet} tone="strong" hint="বাজার + অতিরিক্ত" />
        <Stat label="গড় মিল রেট" value={avgRate.length ? taka(avgRate.reduce((t, r) => t + r.s.mealRate, 0) / avgRate.length) : "—"} icon={Scale} tone="indigo" />
        <Stat label="এ মাসের বাজার" value={latest ? taka(latest.s.totalMarket) : "—"} icon={ShoppingBasket} />
        <Stat label="এ মাসের জরিমানা" value={latest ? taka(latest.fines) : "—"} icon={Gavel} />
      </StatGrid>

      <PrintSheet id="reports" title="মাসিক হিসাবের রিপোর্ট" subtitle="শেষ ১২ মাস">
      <Card title="মাসভিত্তিক সারাংশ" flush>
        {rows.length ? (
          <div className="scroll-x">
            <table className="stack data-table min-w-[58rem] text-right tabular-nums">
              <thead>
                <tr>
                  <th className="text-left">মাস</th><th className="text-right">মোট মিল</th><th className="text-right">বাজার</th><th className="text-right">মিল রেট</th>
                  <th className="text-right">অতিরিক্ত</th><th className="text-right">জনপ্রতি</th><th className="text-right">জমা</th><th className="text-right">জরিমানা</th>
                  <th className="text-right">বাকি আছে</th><th className="text-right print:hidden">ফাইল</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ p, s, deposits, fines, owing }) => (
                  <tr key={p.id}>
                    <th scope="row" className="text-left">
                      <span className="font-semibold text-navy">{monthBn(p.month)} {p.year}</span>{" "}
                      <Badge tone={p.status === "open" ? "warn" : "ok"}>{p.status === "open" ? "চলছে" : "বন্ধ"}</Badge>
                    </th>
                    <td data-label="মোট মিল">{qty(s.totalMeals)}</td>
                    <td data-label="বাজার">{taka(s.totalMarket)}</td>
                    <td data-label="মিল রেট" className="font-semibold text-navy">{taka(s.mealRate)}</td>
                    <td data-label="অতিরিক্ত">{taka(s.totalExtra)}</td>
                    <td data-label="জনপ্রতি">{taka(s.extraPerMember)}</td>
                    <td data-label="জমা" className="text-emerald-600">{taka(deposits)}</td>
                    <td data-label="জরিমানা">{fines ? taka(fines) : "—"}</td>
                    <td data-label="বাকি আছে" className={owing.length ? "text-danger" : ""}>
                      {owing.length ? `${owing.length} জন · ${taka(owing.reduce((t, x) => t - x.closing, 0))}` : "—"}
                    </td>
                    <td className="print:hidden">
                      <a href={`/dashboard/period/csv?m=${p.year}-${String(p.month).padStart(2, "0")}`} download className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
                        <Download className="size-4" /> CSV
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty title="এখনো কোনো মাস খোলা হয়নি" /></div>
        )}
      </Card>
      </PrintSheet>
      <p className="text-xs text-muted print:hidden">প্রতিটি মাসের সদস্যভিত্তিক বিস্তারিত ‘মাসিক হিসাব’ ও ‘ইনভয়েস’ পাতায়; সবার জন্য খোলা খাতা ওয়েবসাইটের ‘খরচের হিসাব’ পাতায়।</p>
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ReportsContent />
    </Suspense>
  );
}
