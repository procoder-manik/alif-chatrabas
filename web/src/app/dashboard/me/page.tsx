import { Fragment, Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck2, Coins, Receipt, Scale, Sparkles, ShoppingBasket, UtensilsCrossed, Wallet, Wheat } from "lucide-react";
import { Loading } from "@/components/loading";
import { Badge, Card, Empty, MonthNav, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { balanceStatus } from "@/lib/calc/period";
import { DEMO_MEMBERS, getMyDuties, getPeriodSheet } from "@/lib/data/dashboard";
import { getViewer, isManager, resolveMonth } from "@/lib/data/viewer";
import { dateBn, monthBn, qty, taka, todayBD } from "@/lib/format";
import { MyRent } from "./my-rent";
import { MyCleaningActions, MyMarketActions } from "./duty-actions";
import { MakeupButton } from "./makeup";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "আমার হিসাব" };

async function MyAccountContent({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ m }, viewer] = await Promise.all([searchParams, getViewer()]);
  const { period, year, month } = await resolveMonth(m);
  const header = (
    <PageHeader title={`আমার হিসাব`} subtitle={`${viewer.name} — ${monthBn(month)} ${year}`}>
      <MonthNav year={year} month={month} basePath="/dashboard/me" />
    </PageHeader>
  );
  if (!period) return <div className="space-y-6">{header}<Notice>এই মাস এখনো খোলা হয়নি।</Notice></div>;

  const supabase = await createClient();
  const todayIso = todayBD();
  const [sheet, duties, toiletRows, myFines, myMakeups, mates, nextToilet, nextMarket] = await Promise.all([
    getPeriodSheet(period),
    getMyDuties(viewer.memberId),
    supabase ? supabase.from("toilets").select("id, code").eq("is_active", true).order("code") : Promise.resolve({ data: [] as { id: number; code: string }[] }),
    supabase && !viewer.demo
      ? supabase.from("fines").select("id, fine_date, amount, reason, voided_at, void_reason, rule_code").eq("period_id", period.id).eq("member_id", viewer.memberId).order("fine_date")
      : Promise.resolve({ data: [] as { id: string; fine_date: string; amount: number; reason: string; voided_at: string | null; void_reason: string | null; rule_code: string | null }[] }),
    supabase && !viewer.demo
      ? supabase.from("duty_makeup_requests").select("duty_id, status, requested_date, decision_note").eq("member_id", viewer.memberId).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as { duty_id: string; status: string; requested_date: string | null; decision_note: string | null }[] }),
    supabase ? supabase.from("members").select("id, full_name").eq("member_type", "boarder").eq("status", "active").order("full_name") : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
    supabase ? supabase.from("cleaning_duties").select("duty_date").gte("duty_date", todayIso).not("status", "in", "(reassigned,cancelled)").order("duty_date").limit(40) : Promise.resolve({ data: [] as { duty_date: string }[] }),
    supabase ? supabase.from("market_days").select("market_date").gte("market_date", todayIso).is("deleted_at", null).eq("status", "planned").order("market_date").limit(6) : Promise.resolve({ data: [] as { market_date: string }[] }),
  ]);
  const [swapC, swapM] = supabase && !viewer.demo
    ? await Promise.all([supabase.rpc("swappable_turns", { p_kind: "cleaning" }), supabase.rpc("swappable_turns", { p_kind: "market" })])
    : [{ data: [] }, { data: [] }];
  const swapsFor = (kind: "cleaning" | "market") =>
    ((kind === "cleaning" ? swapC.data : swapM.data) ?? []).map((x: { duty_id: string; member_id: string; on_date: string }) => ({ dutyId: x.duty_id, memberId: x.member_id, date: x.on_date }));
  const suggestFor = (kind: "cleaning" | "market") =>
    kind === "cleaning" ? [...new Set((nextToilet.data ?? []).map((x) => x.duty_date))].slice(0, 4) : (nextMarket.data ?? []).map((x) => x.market_date).slice(0, 4);
  const others = (mates.data ?? []).filter((x) => x.id !== viewer.memberId).map((x) => ({ id: x.id, name: x.full_name }));
  const makeupBy = new Map<string, { status: string; requested_date: string | null; decision_note: string | null }>();
  for (const x of myMakeups.data ?? []) if (!makeupBy.has(x.duty_id)) makeupBy.set(x.duty_id, x);
  const toilets = (toiletRows.data ?? []).map((t) => ({ id: t.id, label: `টয়লেট ${t.code.slice(2)}` }));
  const today = todayBD();
  const weekAgo = new Date(Date.parse(`${today}T00:00:00Z`) - 14 * 86_400_000).toISOString().slice(0, 10);
  const myId = viewer.demo ? DEMO_MEMBERS.find((d) => d.name === viewer.name)?.id : viewer.memberId;
  const me = sheet.members.find((x) => x.id === myId);

  if (!me) return <div className="space-y-6">{header}<Empty icon={Wallet} title="এই মাসে আপনার কোনো হিসাব নেই" /></div>;

  const status = balanceStatus(me.closing);
  const lines: [string, number, "+" | "−" | ""][] = [
    ["আগের মাসের ব্যালেন্স", me.opening, ""],
    ["এই মাসে জমা", me.deposits, "+"],
    [`মিল খরচ (${qty(me.billableMeals)} মিল × ${taka(sheet.mealRate)})`, me.mealCost, "−"],
    ...(me.guestMeals > 0 ? [[`গেস্ট মিল (${qty(me.guestMeals)})`, me.guestCost, "−"] as [string, number, "−"]] : []),
    ["অতিরিক্ত খরচের ভাগ (বিদ্যুৎ, খালা, ওয়াইফাই…)", me.extraShare, "−"],
    ...(me.roomRent > 0 ? [["রুম ভাড়া", me.roomRent, "−"] as [string, number, "−"]] : []),
    ...(me.otherCharges > 0 ? [["উন্নয়ন ফি ও অন্যান্য চার্জ", me.otherCharges, "−"] as [string, number, "−"]] : []),
    ...(me.fines > 0 ? [["জরিমানা", me.fines, "−"] as [string, number, "−"]] : []),
  ];

  const missed = duties.filter((d) => d.status === "missed" || (d.status === "assigned" && d.date < today));
  const missedKey = (d: (typeof duties)[number]) => (d.kind === "market" ? d.shopperId : d.id) ?? "";

  return (
    <div className="space-y-6">
      {header}

      {missed.length > 0 && (
        <Card
          title={`মিস হওয়া দায়িত্ব: টয়লেট ${missed.filter((d) => d.kind === "cleaning").length}টি, বাজার ${missed.filter((d) => d.kind === "market").length}টি`}
          description="কে আপনার হয়ে করেছেন বা করবেন, আর আপনি কবে করবেন — আবেদন করুন; ম্যানেজার অনুমোদন দিলে জরিমানা মাফ হবে"
          flush
        >
          <ul className="divide-y divide-line">
            {missed.map((d) => {
              const req = makeupBy.get(missedKey(d));
              return (
                <li key={`${d.kind}-${missedKey(d)}`} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-danger/10 text-danger">
                    {d.kind === "market" ? <ShoppingBasket className="size-4" /> : <Sparkles className="size-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-navy">{d.kind === "market" ? "বাজার" : `টয়লেট পরিষ্কার — ${d.detail}`}</span>
                    <span className="block text-xs text-danger">{dateBn(d.date, true)} তারিখে ছিল — এখনো করেননি</span>
                  </span>
                  {req?.status === "pending" ? (
                    <Badge tone="warn">আবেদন অপেক্ষায়</Badge>
                  ) : missedKey(d) ? (
                    <span className="flex flex-col items-end gap-1">
                      {req?.status === "rejected" && <span className="max-w-60 text-right text-xs text-danger">আগের আবেদন গ্রহণ করা হয়নি{req.decision_note ? `: ${req.decision_note}` : ""}</span>}
                      <MakeupButton kind={d.kind} dutyId={missedKey(d)} label={`${d.kind === "market" ? "বাজার" : d.detail}, ${dateBn(d.date, true)}`} today={today} members={others} swaps={swapsFor(d.kind)} suggest={suggestFor(d.kind)} />
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {(myFines.data ?? []).length > 0 && (
        <Card title={`আমার জরিমানা (${monthBn(month)})`} description="এই টাকা মাসের হিসাবে আপনার খরচের সঙ্গে যোগ হয়" flush>
          <ul className="divide-y divide-line">
            {(myFines.data ?? []).map((f) => (
              <li key={f.id} className={`flex items-start gap-3 px-5 py-3 text-sm ${f.voided_at ? "opacity-60" : ""}`}>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-navy">{f.reason.replace(/^স্বয়ংক্রিয়: /, "")}</span>
                  <span className="block text-xs text-muted">{dateBn(f.fine_date)}{f.voided_at && ` — উঠিয়ে নেওয়া হয়েছে${f.void_reason ? `: ${f.void_reason}` : ""}`}</span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <span className={`font-bold tabular-nums ${f.voided_at ? "text-muted line-through" : "text-danger"}`}>{taka(Number(f.amount))}</span>
                  {(() => {
                    if (f.voided_at || (f.rule_code !== "missed_cleaning" && f.rule_code !== "missed_market")) return null;
                    const kind = f.rule_code === "missed_cleaning" ? "cleaning" : "market";
                    const d = missed.find((x) => x.kind === kind && missedKey(x));
                    if (!d) return null;
                    if (makeupBy.get(missedKey(d))?.status === "pending") return <Badge tone="warn">আবেদন অপেক্ষায়</Badge>;
                    return <MakeupButton kind={kind} dutyId={missedKey(d)} label={`${kind === "market" ? "বাজার" : d.detail}, ${dateBn(d.date, true)}`} today={today} members={others} swaps={swapsFor(kind)} suggest={suggestFor(kind)} buttonLabel="মাফের আবেদন" />;
                  })()}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section className={`panel flex flex-wrap items-center justify-between gap-4 p-6 ${status.tone === "due" ? "border-danger/30" : status.tone === "credit" ? "border-emerald/30" : ""}`}>
        <div>
          <p className="text-sm text-muted">বর্তমান ব্যালেন্স {period.status === "open" && "(মাস চলছে)"}</p>
          <p className={`display mt-1 text-4xl font-extrabold tabular-nums sm:text-5xl ${status.tone === "due" ? "text-danger" : status.tone === "credit" ? "text-emerald-600" : "text-navy"}`}>
            {taka(Math.abs(me.closing))}
          </p>
          <p className="mt-1 font-semibold text-slate">আপনি {status.bn}</p>
        </div>
        {isManager(viewer) && (
          <Link href="/dashboard/meals" className="btn-primary">
            <UtensilsCrossed className="size-4" /> আজকের মিল এন্ট্রি
          </Link>
        )}
      </section>

      <StatGrid>
        <Stat label="এ মাসে মিল" value={qty(me.ownMeals)} icon={UtensilsCrossed} hint={me.ownMeals < me.billableMeals ? `বিল হবে ${qty(me.billableMeals)} মিলের` : undefined} />
        <Stat label="মিল রেট" value={taka(sheet.mealRate)} icon={Scale} tone="strong" />
        <Stat label="মোট জমা" value={taka(me.deposits)} icon={Coins} tone="green" />
        <Stat label="মোট খরচ" value={taka(me.totalCost)} icon={Receipt} />
      </StatGrid>

      {!viewer.demo && <MyRent memberId={viewer.memberId} />}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card title="হিসাবের বিবরণ" description="মাস শেষে বন্ধ হলে চূড়ান্ত হবে" flush>
          <dl className="divide-y divide-line">
            {lines.map(([label, v, sign]) => (
              <div key={label} className="flex items-baseline justify-between gap-4 px-5 py-3 text-sm">
                <dt className="text-slate">{label}</dt>
                <dd className="font-semibold tabular-nums text-navy">
                  {sign && <span className="mr-1 text-muted">{sign}</span>}
                  {taka(v)}
                </dd>
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-4 bg-canvas px-5 py-4">
              <dt className="font-bold text-navy">ব্যালেন্স</dt>
              <dd className={`text-lg font-extrabold tabular-nums ${status.tone === "due" ? "text-danger" : status.tone === "credit" ? "text-emerald-600" : "text-navy"}`}>
                {taka(me.closing)} <span className="text-sm font-semibold">{status.bn}</span>
              </dd>
            </div>
          </dl>
        </Card>

        <div className="space-y-6">
          <Card title="চাল" description="পট হিসেবে">
            <StatGrid cols={3}>
              <Stat label="জমা" value={qty(me.riceOpening + me.riceDeposit)} icon={Wheat} />
              <Stat label="খরচ" value={qty(me.riceUsed)} />
              <Stat label={me.riceClosing >= 0 ? "জমা আছে" : "বাকি"} value={qty(Math.abs(me.riceClosing))} tone={me.riceClosing < 0 ? "due" : "credit"} />
            </StatGrid>
          </Card>

          <Card title="আমার দায়িত্ব" description="নতুনগুলো উপরে — কাজ শেষে এখান থেকেই ‘সম্পন্ন’ করুন; না পারলে বদলি দিন" flush>
            {duties.length ? (
              <ul className="divide-y divide-line">
                {duties.map((d, i) => (
                  <Fragment key={`${d.kind}-${d.id ?? d.date}-${i}`}>
                  {(i === 0 || duties[i - 1].date.slice(0, 7) !== d.date.slice(0, 7)) && (
                    <li className="bg-canvas px-5 py-1.5 text-xs font-bold text-slate">{monthBn(Number(d.date.slice(5, 7)))} {d.date.slice(0, 4)}</li>
                  )}
                  <li key={`${d.kind}-${d.id ?? d.date}`} className={`flex items-center gap-3 px-5 py-3 text-sm ${d.date === today && d.status === "assigned" ? "bg-amber/5" : ""}`}>
                    <span className="flex size-9 items-center justify-center rounded-lg bg-navy/5 text-navy">
                      {d.kind === "market" ? <ShoppingBasket className="size-4" /> : <Sparkles className="size-4" />}
                    </span>
                    <span className="flex-1">
                      <span className="block font-semibold text-navy">{d.kind === "market" ? "বাজার" : "টয়লেট পরিষ্কার"}</span>
                      {d.detail && <span className="block text-xs text-muted">{d.detail}</span>}
                    </span>
                    <span className="text-right">
                      <span className="block font-medium text-navy">{dateBn(d.date, true)}</span>
                      {d.status === "missed" ? <Badge tone="due">এখনো করেননি</Badge>
                        : d.status === "approved" ? <Badge tone="ok">সম্পন্ন</Badge>
                        : d.status === "waiting" ? <Badge tone="warn">অনুমোদনের অপেক্ষায়</Badge>
                        : d.date === today ? <Badge tone="ink">আজ</Badge>
                        : d.date < today ? <Badge tone="due">এখনো করেননি</Badge>
                        : <Badge tone="muted">সামনে</Badge>}
                      {d.kind === "market" && d.id && (d.status === "assigned" || d.status === "missed") && d.date <= today && (
                        <MyMarketActions id={d.id} label={dateBn(d.date, true)} />
                      )}
                      {d.kind === "cleaning" && d.id && (d.status === "assigned" || d.status === "missed") && d.date <= today && (
                        <MyCleaningActions id={d.id} label={`${dateBn(d.date, true)}, ${d.detail}`} toiletId={d.toiletId ?? 1} toilets={toilets} today={today} minDate={d.date < weekAgo ? d.date : weekAgo} />
                      )}
                      {d.status === "assigned" && d.date >= today && missedKey(d) && (
                        makeupBy.get(missedKey(d))?.status === "pending"
                          ? <span className="mt-1 block"><Badge tone="warn">বদলের আবেদন অপেক্ষায়</Badge></span>
                          : <span className="mt-1 block"><MakeupButton kind={d.kind} dutyId={missedKey(d)} label={`${d.kind === "market" ? "বাজার" : d.detail}, ${dateBn(d.date, true)}`} today={today} members={others} swaps={swapsFor(d.kind)} suggest={suggestFor(d.kind).filter((x) => x !== d.date)} upcoming /></span>
                      )}
                      {d.kind === "market" && d.id && d.status === "assigned" && d.date > today && (
                        <Link href={`/dashboard/market/${d.id}`} className="mt-1 block text-xs font-semibold text-emerald-600 underline underline-offset-4">
                          কী কিনতে হবে দেখুন
                        </Link>
                      )}
                    </span>
                  </li>
                  </Fragment>
                ))}
              </ul>
            ) : (
              <div className="p-5"><Empty icon={CalendarCheck2} title="সামনে কোনো দায়িত্ব নেই" /></div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function MyAccountPage(props: Parameters<typeof MyAccountContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <MyAccountContent {...props} />
    </Suspense>
  );
}
