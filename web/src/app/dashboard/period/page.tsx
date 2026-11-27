import { Suspense } from "react";
import type { Metadata } from "next";
import { Coins, Download, Scale, Users, UtensilsCrossed } from "lucide-react";
import { Loading } from "@/components/loading";
import { Card, MonthNav, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { balanceStatus } from "@/lib/calc/period";
import { getPeriodSheet } from "@/lib/data/dashboard";
import { getViewer, isManager, resolveMonth } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { monthBn, qty, taka } from "@/lib/format";
import { ClosePanel } from "./close-panel";

export const metadata: Metadata = { title: "মাসিক হিসাব" };

const COLS = ["নাম", "আগের", "জমা", "মিল", "বিলযোগ্য", "গেস্ট", "মিল খরচ", "অতিরিক্ত", "অন্যান্য", "জরিমানা", "মোট খরচ", "ব্যালেন্স"];

async function PeriodContent({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ m }, viewer] = await Promise.all([searchParams, getViewer()]);
  const { period, year, month } = await resolveMonth(m);
  const header = (
    <PageHeader title="মাসিক হিসাব" subtitle={`${monthBn(month)} ${year} — ${period ? (period.status === "closed" ? "চূড়ান্ত (Close হয়েছে)" : "চলমান, চূড়ান্ত নয়") : "মাস খোলা হয়নি"}`}>
      <MonthNav year={year} month={month} basePath="/dashboard/period" />
      {period && (
        <a href={`/dashboard/period/csv?m=${period.startsOn.slice(0, 7)}`} className="btn-outline" download>
          <Download className="size-4" /> CSV
        </a>
      )}
    </PageHeader>
  );
  if (!period) return <div className="space-y-6">{header}<Notice>এই মাস এখনো খোলা হয়নি।</Notice></div>;

  const sheet = await getPeriodSheet(period);
  const supabase = await createClient();
  const mealManagerId = supabase
    ? (await supabase.from("billing_periods").select("meal_manager_id").eq("id", period.id).single()).data?.meal_manager_id ?? null
    : null;
  const due = sheet.members.filter((x) => x.closing < 0);

  return (
    <div className="space-y-6">
      {header}

      <StatGrid>
        <Stat label="মোট বাজার" value={taka(sheet.totalMarket)} icon={Coins} tone="indigo" />
        <Stat label="মোট মিল" value={qty(sheet.totalMeals)} icon={UtensilsCrossed} hint="ন্যূনতম ১৪ ও গেস্ট সহ" />
        <Stat label="মিল রেট" value={taka(sheet.mealRate)} icon={Scale} tone="strong" hint="মোট বাজার ÷ মোট মিল" />
        <Stat label="জনপ্রতি অতিরিক্ত" value={taka(sheet.extraPerMember)} icon={Users} hint={`${due.length} জনের টাকা বাকি`} />
      </StatGrid>

      {(isManager(viewer) || viewer.roles.includes("admin")) && <ClosePanel period={period} viewer={viewer} mealManagerId={mealManagerId} />}

      <Card title="সবার হিসাব" description={`Rounding পার্থক্য ${taka(sheet.roundingDifference)} (লুকানো হয়নি)`} flush>
        <div className="scroll-x">
          <table className="data-table min-w-[64rem] text-right tabular-nums">
            <thead>
              <tr>
                {COLS.map((c, i) => (
                  <th key={c} className={i === 0 ? "sticky left-0 bg-canvas text-left" : "text-right"}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sheet.members.map((x) => {
                const s = balanceStatus(x.closing);
                const mine = x.id === viewer.memberId || x.name === viewer.name;
                return (
                  <tr key={x.id} className={mine ? "bg-emerald/5" : undefined}>
                    <th scope="row" className="sticky left-0 bg-surface text-left font-semibold text-navy">{x.name}</th>
                    <td>{taka(x.opening)}</td>
                    <td className="text-emerald-600">{taka(x.deposits)}</td>
                    <td>{qty(x.ownMeals)}</td>
                    <td>{qty(x.billableMeals)}</td>
                    <td>{x.guestMeals ? qty(x.guestMeals) : "—"}</td>
                    <td>{taka(x.mealCost + x.guestCost)}</td>
                    <td>{taka(x.extraShare)}</td>
                    <td>{x.otherCharges + x.roomRent ? taka(x.otherCharges + x.roomRent) : "—"}</td>
                    <td>{x.fines ? taka(x.fines) : "—"}</td>
                    <td className="font-semibold">{taka(x.totalCost)}</td>
                    <td className={`font-bold ${s.tone === "due" ? "text-danger" : s.tone === "credit" ? "text-emerald-600" : ""}`}>
                      {taka(x.closing)} <span className="text-xs font-medium">{s.bn}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default function PeriodPage(props: Parameters<typeof PeriodContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <PeriodContent {...props} />
    </Suspense>
  );
}
