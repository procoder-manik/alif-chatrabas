import { Suspense } from "react";
import { Loading } from "@/components/loading";
import type { Metadata } from "next";
import { balanceStatus } from "@/lib/calc/period";
import { getPeriodSheet } from "@/lib/data/dashboard";
import { getCurrentPeriod, getViewer } from "@/lib/data/viewer";
import { monthBn, qty, taka } from "@/lib/format";

export const metadata: Metadata = { title: "মাসের হিসাব" };
const COLS = [
  "নাম",
  "আগের",
  "জমা",
  "মিল",
  "বিলযোগ্য",
  "গেস্ট",
  "মিল খরচ",
  "অতিরিক্ত",
  "জরিমানা",
  "মোট খরচ",
  "ব্যালেন্স",
] as const;

async function PeriodPageContent() {
  const [viewer, period] = await Promise.all([getViewer(), getCurrentPeriod()]);
  if (!period) return <p className="text-lg">এই মাস এখনো খোলা হয়নি।</p>;
  const sheet = await getPeriodSheet(period);
  const due = sheet.members.filter((m) => m.closing < 0).length;

  return (
    <main>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-2xl font-bold text-navy sm:text-3xl">
            মোট হিসাব
          </h1>
          <p className="mt-1 text-sm text-muted">
            {monthBn(period.month)} {period.year} — {period.status === "open" ? "চলমান (চূড়ান্ত নয়)" : "Close হয়েছে"}
          </p>
        </div>
        <a href="/dashboard/period/csv" className="btn-outline text-sm" download>
          CSV ডাউনলোড
        </a>
      </div>

      <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-4 border-y border-rule py-5 sm:grid-cols-4">
        <Fig bn="মোট বাজার" v={taka(sheet.totalMarket)} />
        <Fig bn="মোট মিল" v={qty(sheet.totalMeals)} />
        <Fig bn="মিল রেট" v={taka(sheet.mealRate)} emphasis />
        <Fig bn="জনপ্রতি অতিরিক্ত" v={taka(sheet.extraPerMember)} />
      </dl>
      <p className="mt-3 text-sm text-muted">
        মিল রেট = মোট বাজার ÷ মোট মিল (গেস্ট সহ)। Rounding পার্থক্য: {taka(sheet.roundingDifference)}। {due} জনের টাকা বাকি।
      </p>

      <div className="panel mt-6 overflow-x-auto">
        <table className="w-full min-w-[56rem] text-right tabular-nums">
          <thead className="border-b-2 border-ink/80 text-ink">
            <tr>
              {COLS.map((bn, i) => (
                <th key={bn} scope="col" className={`px-3 py-3 font-semibold ${i === 0 ? "sticky left-0 bg-sheet text-left" : ""}`}>
                  {bn}
                 
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sheet.members.map((m) => {
              const s = balanceStatus(m.closing);
              const mine = viewer.name === m.name;
              return (
                <tr key={m.id} className={`border-b border-rule last:border-0 ${mine ? "bg-highlight/50" : ""}`}>
                  <th scope="row" className="sticky left-0 bg-inherit px-3 py-2.5 text-left font-medium">
                    {m.name}
                  </th>
                  <td className="px-3">{taka(m.opening)}</td>
                  <td className="px-3">{taka(m.deposits)}</td>
                  <td className="px-3">{qty(m.ownMeals)}</td>
                  <td className="px-3">{qty(m.billableMeals)}</td>
                  <td className="px-3">{m.guestMeals ? qty(m.guestMeals) : "—"}</td>
                  <td className="px-3">{taka(m.mealCost + m.guestCost)}</td>
                  <td className="px-3">{taka(m.extraShare)}</td>
                  <td className="px-3">{m.fines ? taka(m.fines) : "—"}</td>
                  <td className="px-3 font-semibold">{taka(m.totalCost)}</td>
                  <td className={`px-3 font-bold ${s.tone === "due" ? "text-due" : s.tone === "credit" ? "text-credit" : ""}`}>
                    {taka(m.closing)} <span className="text-sm font-medium">{s.bn}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}

function Fig({ bn, v, emphasis }: { bn: string; v: string; emphasis?: boolean }) {
  return (
    <div>
      <dt className="text-sm text-muted">
        {bn}
      </dt>
      <dd className={`display mt-1 font-bold tabular-nums ${emphasis ? "text-4xl text-margin" : "text-3xl text-ink"}`}>{v}</dd>
    </div>
  );
}

export default function PeriodPage() {
  return (
    <Suspense fallback={<Loading />}>
      <PeriodPageContent />
    </Suspense>
  );
}
