import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, CalendarRange, ClipboardList, Coins, ShoppingBasket, Store, Trash2 } from "lucide-react";
import { ActionForm, Submit } from "@/components/forms";
import { Loading } from "@/components/loading";
import { PrintActions } from "@/components/print-actions";
import { PrintSheet } from "@/components/print-sheet";
import { Avatar, Badge, Card, Empty, Field, MonthNav, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { getActiveMembers, getMarketDays, getTrashedDays, MARKET_STATUS } from "@/lib/data/market";
import { canWrite, getViewer, isManager, resolveMonth } from "@/lib/data/viewer";
import { dateBn, monthBn, qty, taka, todayBD } from "@/lib/format";
import { createMarketDay, generateSchedule } from "./actions";
import { createClient } from "@/lib/supabase/server";
import { MemberMarketView } from "../my-duty-views";
import { ApproveButton, EditDayButton, TrashActions, TrashButton, UnapproveButton } from "./market-buttons";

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

  const [days, members, trashed] = await Promise.all([getMarketDays(period), getActiveMembers(), getTrashedDays(period)]);
  // How many market days each person has this month (done / total)
  const perPerson = members.map((mem) => {
    const mine = days.filter((d) => d.status !== "cancelled" && d.shoppers.some((s) => s.memberId === mem.id));
    return { ...mem, total: mine.length, done: mine.filter((d) => d.status === "done" || d.status === "approved").length };
  });
  const today = todayBD();
  const counted = days.filter((d) => d.status === "done" || d.status === "approved");
  const total = counted.reduce((s, d) => s + (d.actual ?? 0), 0);
  const pending = days.filter((d) => d.status === "planned");
  const toApprove = days.filter((d) => d.status === "done");
  const writable = canWrite(viewer, period);
  const manager = isManager(viewer);

  // Ordinary members: only their own market days, and counts (no amounts) for everyone
  if (!manager) {
    const supa = await createClient();
    const [{ data: swapRows }, { data: reqs }] = supa && !viewer.demo
      ? await Promise.all([
          supa.rpc("swappable_turns", { p_kind: "market" }),
          supa.from("duty_makeup_requests").select("duty_id").eq("member_id", viewer.memberId).eq("status", "pending"),
        ])
      : [{ data: [] }, { data: [] }];
    const mine = days
      .filter((d) => d.status !== "cancelled" && d.shoppers.some((s) => s.memberId === viewer.memberId && s.status !== "reassigned" && s.status !== "cancelled"))
      .map((d) => ({
        id: d.id, shopperId: d.shoppers.find((s) => s.memberId === viewer.memberId && s.status !== "reassigned" && s.status !== "cancelled")!.id,
        date: d.date, status: d.status, amount: d.actual,
        with: d.shoppers.filter((s) => s.memberId !== viewer.memberId && (s.status === "assigned" || s.status === "done")).map((s) => s.name),
      }));
    return (
      <div className="space-y-6">
        {header}
        <MemberMarketView
          days={mine}
          counts={perPerson.map((p) => ({ name: p.name, total: p.total, done: p.done }))}
          today={today}
          members={members.filter((x) => x.id !== viewer.memberId).map((x) => ({ id: x.id, name: x.name }))}
          swaps={((swapRows ?? []) as { duty_id: string; member_id: string; on_date: string }[]).map((x) => ({ dutyId: x.duty_id, memberId: x.member_id, date: x.on_date }))}
          pending={((reqs ?? []) as { duty_id: string }[]).map((r) => r.duty_id)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      {days.length > 0 && <PrintActions target="market-schedule" fileName={`bazar-talika-${year}-${String(month).padStart(2, "0")}`} />}

      <PrintSheet id="market-schedule" title="মাসের বাজার তালিকা" subtitle={`${monthBn(month)} ${year}`} className="print-only">
        <table className="print-table">
          <thead>
            <tr>
              <th className="w-10">#</th><th>তারিখ</th><th>বাজারকারী</th><th className="num">মিল (দুপুর / রাত)</th>
              <th className="num">খরচ</th><th>অবস্থা</th>
            </tr>
          </thead>
          <tbody>
            {days.filter((d) => d.status !== "cancelled").map((d, i) => (
              <tr key={d.id}>
                <td>{i + 1}</td>
                <td className="whitespace-nowrap font-semibold">{dateBn(d.date, true)}</td>
                <td>{d.shoppers.map((s) => s.name).join(", ")}</td>
                <td className="num">{d.lunchMeals ?? "—"} / {d.nightMeals ?? "—"}</td>
                <td className="num">{d.actual == null ? "" : taka(d.actual)}</td>
                <td>{MARKET_STATUS[d.status].label}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><th colSpan={4} className="num">মোট বাজার খরচ ({counted.length} দিন)</th><td className="num">{taka(total)}</td><td /></tr>
          </tfoot>
        </table>
        <h3 className="print-keep mt-6 mb-2 text-sm font-bold text-navy">কে কয়টা বাজার করছেন (সম্পন্ন / মোট)</h3>
        <p className="print-keep text-sm leading-7">
          {perPerson.map((p) => `${p.name} ${p.done}/${p.total}`).join(" · ")}
        </p>
      </PrintSheet>

      <StatGrid>
        <Stat label="মোট বাজার খরচ" value={taka(total)} icon={Coins} tone="strong" hint="সম্পন্ন ও অনুমোদিত বাজার" />
        <Stat label="বাজার হয়েছে" value={`${counted.length} দিন`} icon={ShoppingBasket} hint={counted.length ? `গড় ${taka(total / counted.length)}` : undefined} />
        <Stat label="বাকি বাজার" value={`${pending.length} দিন`} icon={CalendarClock} tone={pending.some((d) => d.date < today) ? "warn" : "plain"} />
        <Stat label="অনুমোদন বাকি" value={`${toApprove.length} টি`} icon={ClipboardList} tone={toApprove.length ? "warn" : "plain"} />
      </StatGrid>

      <Card title="কে কয়টা বাজার করছেন" description="এ মাসে প্রত্যেকের বাজারের সংখ্যা (সম্পন্ন / মোট)">
        <ul className="flex flex-wrap gap-2">
          {perPerson.map((p) => {
            const tone =
              p.total === 0 ? "border-amber/40 bg-amber/10 text-amber-800"
              : p.total === 1 ? "border-navy/15 bg-navy/5 text-navy"
              : p.total === 2 ? "border-emerald/30 bg-emerald/10 text-emerald-700"
              : "border-navy bg-navy text-white";
            return (
              <li key={p.id} className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm ${tone} ${p.id === viewer.memberId ? "ring-2 ring-emerald" : ""}`}>
                <span className="font-semibold">{p.name}</span>
                <span className="rounded-md bg-white/60 px-1.5 text-xs font-bold tabular-nums text-navy">{p.done}/{p.total}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span><span className="mr-1 inline-block size-2 rounded-full bg-amber" />কোনো বাজার নেই</span>
          <span><span className="mr-1 inline-block size-2 rounded-full bg-navy/30" />১টি</span>
          <span><span className="mr-1 inline-block size-2 rounded-full bg-emerald" />২টি</span>
          <span><span className="mr-1 inline-block size-2 rounded-full bg-navy" />৩টি বা বেশি</span>
        </p>
      </Card>

      {writable && manager && (
        <Card title="পুরো মাসের বাজার তালিকা" description="মাসের শুরুতে একবারে তৈরি করুন — যাঁর বাজার কম তিনি আগে (আগের মাসের সংখ্যাও ধরা হয়)। যেসব দিনে আগেই বাজার আছে সেগুলো বাদ যাবে; পরে প্রতিটি দিন বদলানো যাবে।">
          <ActionForm action={generateSchedule} className="grid gap-4 sm:grid-cols-4">
            <input type="hidden" name="period_id" value={period.id} />
            <Field label="শুরুর তারিখ">
              <input type="date" name="from" required defaultValue={period.startsOn} min={period.startsOn} max={period.endsOn} className="field" />
            </Field>
            <Field label="কত দিন পরপর">
              <select name="every" defaultValue="2" className="field">
                {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n === 1 ? "প্রতিদিন" : `${n} দিন পরপর`}</option>)}
              </select>
            </Field>
            <Field label="প্রতি বাজারে কয়জন">
              <select name="per_day" defaultValue="1" className="field">
                {[1, 2, 3].map((n) => <option key={n} value={n}>{n} জন</option>)}
              </select>
            </Field>
            <div className="flex items-end"><Submit><CalendarRange className="size-4" /> তালিকা তৈরি করুন</Submit></div>
          </ActionForm>
        </Card>
      )}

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
          <div className="scroll-x">
            <table className="stack data-table min-w-[52rem]">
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
                      <td data-label="তারিখ" className="whitespace-nowrap">
                        <span className="font-semibold text-navy">{dateBn(d.date, true)}</span>
                        {d.date === today && <Badge tone="ink">আজ</Badge>}
                      </td>
                      <td data-label="বাজারকারী">
                        <div className="flex flex-wrap items-center gap-2">
                          {d.shoppers.map((s) => (
                            <span key={s.id} className="inline-flex items-center gap-1.5">
                              <Avatar name={s.name} size="sm" /> <span className="font-medium">{s.name}</span>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td data-label="মিল (দুপুর/রাত)" className="text-center tabular-nums text-slate">{d.lunchMeals ?? "—"} / {d.nightMeals ?? "—"}</td>
                      <td data-label="অগ্রিম" className="text-right tabular-nums text-slate">{d.advance == null ? "—" : taka(d.advance)}</td>
                      <td data-label="খরচ" className="text-right font-semibold tabular-nums text-navy">
                        {d.actual == null ? "—" : taka(d.actual)}
                        {d.advance != null && d.actual != null && d.advance !== d.actual && (
                          <span className={`block text-xs font-normal ${d.advance - d.actual >= 0 ? "text-emerald-600" : "text-danger"}`}>
                            {d.advance - d.actual >= 0 ? `ফেরত ${taka(d.advance - d.actual)}` : `বাকি ${taka(d.actual - d.advance)}`}
                          </span>
                        )}
                      </td>
                      <td data-label="অবস্থা">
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
                          {manager && writable && d.status === "approved" && <UnapproveButton dayId={d.id} />}
                          {manager && writable && d.status !== "cancelled" && (
                            <EditDayButton
                              day={{ id: d.id, date: d.date, lunchMeals: d.lunchMeals, nightMeals: d.nightMeals, advance: d.advance, note: d.note, shopperIds: d.shoppers.map((s) => s.memberId), actual: d.actual }}
                              members={members}
                              min={period.startsOn}
                              max={period.endsOn}
                            />
                          )}
                          {manager && writable && (d.status === "planned" || d.status === "cancelled" || d.status === "missed") && <TrashButton id={d.id} />}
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

      {manager && trashed.length > 0 && (
        <Card title={`ট্র্যাশ (${trashed.length})`} description="মুছে ফেলা বাজার এখানে থাকে — ফেরত আনুন অথবা স্থায়ীভাবে মুছে দিন" flush>
          <ul className="divide-y divide-line">
            {trashed.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <Trash2 className="size-4 text-muted" aria-hidden />
                <span className="flex-1">
                  <span className="font-semibold text-navy">{dateBn(t.date, true)}</span>
                  <span className="text-muted"> — {t.shoppers.join(", ") || "বাজারকারী নেই"}</span>
                  <span className="block text-xs text-muted">মুছেছেন {t.deletedBy ?? "—"}</span>
                </span>
                {writable && <TrashActions id={t.id} />}
              </li>
            ))}
          </ul>
        </Card>
      )}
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
