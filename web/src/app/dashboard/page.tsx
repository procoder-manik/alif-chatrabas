import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight, CalendarClock, Coins, HandCoins, History, Scale, ShoppingBasket, TrendingDown, UserMinus, Users, UtensilsCrossed, Wallet,
} from "lucide-react";
import { BalanceChart, CashFlowChart, DailyMealsChart } from "@/components/charts";
import { Loading } from "@/components/loading";
import { Badge, Card, Empty, MonthNav, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { describeActivity, getOverview } from "@/lib/data/overview";
import { getViewer, isManager, resolveMonth } from "@/lib/data/viewer";
import { dateBn, monthBn, qty, taka } from "@/lib/format";

export const metadata: Metadata = { title: "সারসংক্ষেপ" };

const MARKET_STATUS: Record<string, { label: string; tone: "ok" | "warn" | "due" | "muted" | "ink" }> = {
  planned: { label: "বাকি", tone: "warn" },
  done: { label: "সম্পন্ন", tone: "ink" },
  approved: { label: "অনুমোদিত", tone: "ok" },
  missed: { label: "মিস", tone: "due" },
  cancelled: { label: "বাতিল", tone: "muted" },
};

async function OverviewContent({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ m }, viewer] = await Promise.all([searchParams, getViewer()]);
  if (!isManager(viewer) && !viewer.roles.includes("dev_manager")) redirect("/dashboard/me");

  const { period, year, month } = await resolveMonth(m);
  const header = (
    <PageHeader title="সারসংক্ষেপ" subtitle={`${monthBn(month)} ${year} — মেসের পুরো মাসের অবস্থা`}>
      <MonthNav year={year} month={month} basePath="/dashboard" />
    </PageHeader>
  );
  if (!period) {
    return (
      <div className="space-y-6">
        {header}
        <Notice>এই মাস এখনো খোলা হয়নি। অ্যাডমিন নতুন মাস খুললে এখানে হিসাব দেখাবে।</Notice>
      </div>
    );
  }

  const canSeeAudit = viewer.roles.includes("admin") || viewer.roles.includes("monitor");
  const o = await getOverview(period, canSeeAudit);
  const { sheet } = o;

  return (
    <div className="space-y-6">
      {header}

      <StatGrid>
        <Stat label="সক্রিয় সদস্য" value={`${o.activeMembers} জন`} icon={Users} hint={`প্রাক্তন ${o.pastMembers} জন`} />
        <Stat label="এ মাসের মোট মিল" value={qty(sheet.totalMeals)} icon={UtensilsCrossed} hint="ন্যূনতম ১৪ ও গেস্ট সহ" />
        <Stat label="চলতি মিল রেট" value={taka(sheet.mealRate)} icon={Scale} tone="strong" hint={period.status === "open" ? "মাস চলছে, চূড়ান্ত নয়" : "চূড়ান্ত"} />
        <Stat label="বাজার খরচ" value={taka(sheet.totalMarket)} icon={ShoppingBasket} tone="indigo" />
        <Stat label="মোট জমা" value={taka(o.totalDeposits)} icon={Coins} tone="green" />
        <Stat label="মোট বকেয়া" value={taka(o.outstanding)} icon={TrendingDown} tone={o.outstanding > 0 ? "due" : "plain"} hint={`${o.outstandingCount} জনের কাছে`} />
        <Stat label="অতিরিক্ত খরচ" value={taka(sheet.totalExtra)} icon={HandCoins} hint={`জনপ্রতি ${taka(sheet.extraPerMember)}`} />
        <Stat label="হাতে নগদ" value={taka(o.cashInHand)} icon={Wallet} tone={o.cashInHand < 0 ? "due" : "plain"} hint="জমা − বাজার − পরিশোধিত খরচ" />
      </StatGrid>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="প্রতিদিনের মিল" description="দুপুর ½ + রাত ½, গেস্ট সহ">
          <DailyMealsChart data={o.days} />
        </Card>
        <Card title="টাকার প্রবাহ" description="মাসের শুরু থেকে মোট জমা বনাম বাজার খরচ">
          <CashFlowChart data={o.days} />
          <div className="mt-3 flex gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-emerald" /> মোট জমা</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-navy" /> বাজার খরচ</span>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr]">
        <Card title="সদস্যদের ব্যালেন্স" description="সবুজ = পাবে, লাল = দিবে (এখন পর্যন্ত)" action={<Link href="/dashboard/period" className="btn-ghost">সব হিসাব <ArrowRight className="size-4" /></Link>}>
          {sheet.members.length ? (
            <BalanceChart data={sheet.members.map((x) => ({ name: x.name, balance: x.closing }))} />
          ) : (
            <Empty icon={Users} title="এই মাসে কোনো সদস্য নেই" />
          )}
        </Card>

        <div className="space-y-6">
          <Card title="সাম্প্রতিক জমা" flush action={<Link href="/dashboard/deposits" className="btn-ghost">সব জমা <ArrowRight className="size-4" /></Link>}>
            {o.recentDeposits.length ? (
              <table className="data-table">
                <tbody>
                  {o.recentDeposits.map((d, i) => (
                    <tr key={i}>
                      <td className="text-muted">{dateBn(d.date)}</td>
                      <th scope="row" className="font-semibold text-navy">{d.name}</th>
                      <td className="text-right font-semibold tabular-nums text-emerald-600">{taka(d.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-5"><Empty icon={Coins} title="এখনো কোনো জমা নেই">জমা পেজ থেকে প্রথম জমা লিখুন।</Empty></div>
            )}
          </Card>

          <Card title="সামনের টয়লেট পালা" flush>
            {o.upcomingDuties.length ? (
              <table className="data-table">
                <tbody>
                  {o.upcomingDuties.map((d, i) => (
                    <tr key={i}>
                      <td className="text-muted">{dateBn(d.date)}</td>
                      <td><Badge tone="ink">{d.toilet}</Badge></td>
                      <th scope="row" className="text-right font-semibold text-navy">{d.name}</th>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-5"><Empty icon={CalendarClock} title="সামনে কোনো পালা নেই" /></div>
            )}
          </Card>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="সাম্প্রতিক বাজার" flush>
          {o.recentMarket.length ? (
            <table className="data-table">
              <thead>
                <tr><th>তারিখ</th><th>বাজারকারী</th><th>অবস্থা</th><th className="text-right">খরচ</th></tr>
              </thead>
              <tbody>
                {o.recentMarket.map((mk, i) => (
                  <tr key={i}>
                    <td className="text-muted">{dateBn(mk.date)}</td>
                    <td className="font-medium text-navy">{mk.shoppers.join(", ") || "—"}</td>
                    <td><Badge tone={MARKET_STATUS[mk.status]?.tone ?? "muted"}>{MARKET_STATUS[mk.status]?.label ?? mk.status}</Badge></td>
                    <td className="text-right font-semibold tabular-nums">{mk.amount == null ? "—" : taka(mk.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="p-5"><Empty icon={ShoppingBasket} title="এই মাসে কোনো বাজার লেখা হয়নি">বাজার মডিউল শিগগিরই আসছে।</Empty></div>
          )}
        </Card>

        {o.activity && (
          <Card title="সাম্প্রতিক কার্যক্রম" description="কে কখন কী বদলেছে" flush>
            {o.activity.length ? (
              <ul className="divide-y divide-line">
                {o.activity.map((a, i) => (
                  <li key={i} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <History className="size-4 shrink-0 text-muted" aria-hidden />
                    <span className="flex-1">
                      <span className="font-medium text-navy">{a.who ?? "সিস্টেম"}</span>{" "}
                      <span className="text-slate">{describeActivity(a)}</span>
                    </span>
                    <time className="text-xs text-muted" dateTime={a.at}>
                      {new Date(a.at).toLocaleString("bn-BD-u-nu-latn", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                    </time>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-5"><Empty icon={UserMinus} title="এখনো কোনো কার্যক্রম নেই" /></div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}

export default function OverviewPage(props: Parameters<typeof OverviewContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <OverviewContent {...props} />
    </Suspense>
  );
}
