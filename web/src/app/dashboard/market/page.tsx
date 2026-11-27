import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, ClipboardList, Coins, ShoppingBasket, Store } from "lucide-react";
import { ActionForm, Submit, VoidButton } from "@/components/forms";
import { Loading } from "@/components/loading";
import { Avatar, Badge, Card, Empty, Field, MonthNav, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { getActiveMembers, getMarketDays, MARKET_STATUS } from "@/lib/data/market";
import { canWrite, getViewer, isManager, resolveMonth } from "@/lib/data/viewer";
import { dateBn, monthBn, qty, taka, todayBD } from "@/lib/format";
import { cancelMarketDay, createMarketDay } from "./actions";
import { ApproveButton } from "./market-buttons";

export const metadata: Metadata = { title: "বাজার" };

async function MarketContent({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ m }, viewer] = await Promise.all([searchParams, getViewer()]);
  const { period, year, month } = await resolveMonth(m);
  const header = (
    <PageHeader title="বাজার" subtitle={`${monthBn(month)} ${year} — বাজারের দায়িত্ব, তালিকা ও খরচ`}>
      <MonthNav year={year} month={month} basePath="/dashboard/market" />
    </PageHeader>
  );
  if (!period) return <div className="space-y-6">{header}<Notice>এই মাস এখনো খোলা হয়নি।</Notice></div>;

  const [days, members] = await Promise.all([getMarketDays(period), getActiveMembers()]);
  const today = todayBD();
  const counted = days.filter((d) => d.status === "done" || d.status === "approved");
  const total = counted.reduce((s, d) => s + (d.actual ?? 0), 0);
  const pending = days.filter((d) => d.status === "planned");
  const toApprove = days.filter((d) => d.status === "done");
  const writable = canWrite(viewer, period);
  const manager = isManager(viewer);

  return (
    <div className="space-y-6">
      {header}

      <StatGrid>
        <Stat label="মোট বাজার খরচ" value={taka(total)} icon={Coins} tone="strong" hint="সম্পন্ন ও অনুমোদিত বাজার" />
        <Stat label="বাজার হয়েছে" value={`${counted.length} দিন`} icon={ShoppingBasket} hint={counted.length ? `গড় ${taka(total / counted.length)}` : undefined} />
        <Stat label="বাকি বাজার" value={`${pending.length} দিন`} icon={CalendarClock} tone={pending.some((d) => d.date < today) ? "warn" : "plain"} />
        <Stat label="অনুমোদন বাকি" value={`${toApprove.length} টি`} icon={ClipboardList} tone={toApprove.length ? "warn" : "plain"} />
      </StatGrid>

      {writable && (
        <Card title="নতুন বাজারের দায়িত্ব" description="তারিখ ও বাজারকারী বাছাই করুন; তালিকা ও খরচ পরে বাজার শিটে লিখবেন">
          <ActionForm action={createMarketDay} className="grid gap-4 md:grid-cols-4">
            <Field label="তারিখ">
              <input type="date" name="market_date" required defaultValue={today >= period.startsOn && today <= period.endsOn ? today : period.startsOn} min={period.startsOn} max={period.endsOn} className="field" />
            </Field>
            <Field label="দুপুরের মিল (বেটি সহ)">
              <input type="number" name="lunch_meals" min={0} step="0.5" className="field" placeholder="যেমন ১৬" />
            </Field>
            <Field label="রাতের মিল (বেটি সহ)">
              <input type="number" name="night_meals" min={0} step="0.5" className="field" placeholder="যেমন ১৭" />
            </Field>
            <Field label="অগ্রিম দেওয়া টাকা (ঐচ্ছিক)">
              <input type="number" name="advance_amount" min={0} step="1" className="field" placeholder="৳" />
            </Field>
            <fieldset className="md:col-span-4">
              <legend className="text-sm font-medium text-slate">বাজারকারী (এক বা একাধিক)</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {members.map((mem) => (
                  <label key={mem.id} className="cursor-pointer">
                    <input type="checkbox" name="shoppers" value={mem.id} className="peer sr-only" />
                    <span className="chip peer-checked:border-navy peer-checked:bg-navy peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-emerald">
                      {mem.name}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex items-end gap-3 md:col-span-4">
              <input name="note" placeholder="মন্তব্য (ঐচ্ছিক)" className="field max-w-md" />
              <Submit>দায়িত্ব যোগ করুন</Submit>
            </div>
          </ActionForm>
        </Card>
      )}

      <Card title="এই মাসের বাজার" flush>
        {days.length === 0 ? (
          <div className="p-5">
            <Empty icon={Store} title="এই মাসে এখনো কোনো বাজার নেই">{writable ? "উপরের ফর্ম থেকে প্রথম বাজারের দায়িত্ব দিন।" : "ম্যানেজার দায়িত্ব দিলে এখানে দেখাবে।"}</Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[52rem]">
              <thead>
                <tr>
                  <th>তারিখ</th><th>বাজারকারী</th><th className="text-center">মিল (দুপুর/রাত)</th>
                  <th className="text-right">অগ্রিম</th><th className="text-right">খরচ</th><th>অবস্থা</th><th className="text-right">কাজ</th>
                </tr>
              </thead>
              <tbody>
                {days.map((d) => {
                  const mine = d.shoppers.some((s) => s.memberId === viewer.memberId);
                  const late = d.status === "planned" && d.date < today;
                  return (
                    <tr key={d.id} className={mine ? "bg-emerald/5" : undefined}>
                      <td className="whitespace-nowrap">
                        <span className="font-semibold text-navy">{dateBn(d.date, true)}</span>
                        {d.date === today && <Badge tone="ink">আজ</Badge>}
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-2">
                          {d.shoppers.map((s) => (
                            <span key={s.id} className="inline-flex items-center gap-1.5">
                              <Avatar name={s.name} size="sm" /> <span className="font-medium">{s.name}</span>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="text-center tabular-nums text-slate">{d.lunchMeals ?? "—"} / {d.nightMeals ?? "—"}</td>
                      <td className="text-right tabular-nums text-slate">{d.advance == null ? "—" : taka(d.advance)}</td>
                      <td className="text-right font-semibold tabular-nums text-navy">
                        {d.actual == null ? "—" : taka(d.actual)}
                        {d.advance != null && d.actual != null && d.advance !== d.actual && (
                          <span className={`block text-xs font-normal ${d.advance - d.actual >= 0 ? "text-emerald-600" : "text-danger"}`}>
                            {d.advance - d.actual >= 0 ? `ফেরত ${taka(d.advance - d.actual)}` : `বাকি ${taka(d.actual - d.advance)}`}
                          </span>
                        )}
                      </td>
                      <td>
                        <Badge tone={late ? "due" : MARKET_STATUS[d.status].tone}>{late ? "দেরি হয়েছে" : MARKET_STATUS[d.status].label}</Badge>
                        {d.approvedBy && <span className="block text-xs text-muted">{d.approvedBy}</span>}
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-2">
                          {(d.status !== "cancelled") && (
                            <Link href={`/dashboard/market/${d.id}`} className="btn-outline h-8 px-3 text-xs">
                              <ClipboardList className="size-3.5" /> {d.itemCount ? `তালিকা (${qty(d.itemCount)})` : "বাজার শিট"}
                            </Link>
                          )}
                          {manager && d.status === "done" && <ApproveButton dayId={d.id} />}
                          {manager && writable && d.status === "planned" && <VoidButton action={cancelMarketDay} id={d.id} />}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export default function MarketPage(props: Parameters<typeof MarketContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <MarketContent {...props} />
    </Suspense>
  );
}
