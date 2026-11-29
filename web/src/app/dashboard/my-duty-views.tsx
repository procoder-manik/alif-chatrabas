import Link from "next/link";
import { CalendarClock, CheckCircle2, ShoppingBasket, Sparkles, TriangleAlert } from "lucide-react";
import { Badge, Card, Empty, Stat, StatGrid } from "@/components/ui";
import { dateBn, taka } from "@/lib/format";
import { MakeupButton } from "./me/makeup";

/* What an ordinary member sees on the market and toilet pages: only their own turns,
   plus how many market days each person has (counts, never amounts). */

export type MyMarketDay = { id: string; shopperId: string; date: string; status: string; amount: number | null; with: string[] };
type Swap = { dutyId: string; memberId: string; date: string };

export function MemberMarketView({ days, counts, today, members = [], swaps = [], pending = [] }: { days: MyMarketDay[]; counts: { name: string; total: number; done: number }[]; today: string; members?: { id: string; name: string }[]; swaps?: Swap[]; pending?: string[] }) {
  const done = days.filter((d) => d.status === "done" || d.status === "approved");
  const upcoming = days.filter((d) => d.status === "planned" && d.date >= today);
  const late = days.filter((d) => d.status === "planned" && d.date < today);
  return (
    <>
      <StatGrid>
        <Stat label="এ মাসে আমার বাজার" value={`${days.length} টি`} icon={ShoppingBasket} tone="strong" />
        <Stat label="করেছি" value={`${done.length} টি`} icon={CheckCircle2} tone="credit" />
        <Stat label="সামনে" value={`${upcoming.length} টি`} icon={CalendarClock} />
        <Stat label="এখনো করিনি" value={`${late.length} টি`} icon={TriangleAlert} tone={late.length ? "due" : "plain"} hint={late.length ? "তারিখ পেরিয়ে গেছে" : undefined} />
      </StatGrid>

      <Card title="আমার বাজারের দিন" description="এ মাসে কোন কোন তারিখে আপনার বাজার — সম্পন্ন করা বা তারিখ বদলের আবেদন ‘আমার হিসাব’ থেকে" flush>
        {days.length ? (
          <ul className="divide-y divide-line">
            {days.map((d) => (
              <li key={d.id} className={`flex flex-wrap items-center gap-3 px-5 py-3 text-sm ${d.date === today ? "bg-amber/5" : ""}`}>
                <span className="flex size-9 items-center justify-center rounded-lg bg-navy/5 text-navy"><ShoppingBasket className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-navy">{dateBn(d.date, true)}</span>
                  {d.with.length > 0 && <span className="block text-xs text-muted">{d.with.join(", ")}-এর সঙ্গে</span>}
                </span>
                <span className="text-right">
                  {d.status === "approved" ? <Badge tone="ok">সম্পন্ন</Badge>
                    : d.status === "done" ? <Badge tone="warn">অনুমোদনের অপেক্ষায়</Badge>
                    : d.date === today ? <Badge tone="ink">আজ</Badge>
                    : d.date < today ? <Badge tone="due">এখনো করেননি</Badge>
                    : <Badge tone="muted">সামনে</Badge>}
                  {d.amount != null && d.amount > 0 && <span className="mt-1 block font-semibold tabular-nums text-navy">{taka(d.amount)}</span>}
                  {d.status === "planned" && d.date >= today && (
                    <Link href={`/dashboard/market/${d.id}`} className="mt-1 block text-xs font-semibold text-emerald-600 underline underline-offset-4">কী কিনতে হবে</Link>
                  )}
                  {d.status === "planned" && (
                    <span className="mt-1 block">
                      {pending.includes(d.shopperId)
                        ? <Badge tone="warn">আবেদন অপেক্ষায়</Badge>
                        : <MakeupButton kind="market" dutyId={d.shopperId} label={`বাজার, ${dateBn(d.date, true)}`} today={today} members={members} swaps={swaps} suggest={swaps.filter((x) => x.date !== d.date).map((x) => x.date).filter((x, i, a) => a.indexOf(x) === i).slice(0, 4)} upcoming={d.date >= today} />}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-5"><Empty icon={ShoppingBasket} title="এ মাসে আপনার কোনো বাজার নেই" /></div>
        )}
      </Card>

      <Card title="কে কয়টা বাজার করছেন" description="এ মাসে প্রত্যেকের বাজারের সংখ্যা (করেছেন / মোট) — কত টাকার তা ওয়েবসাইটের ‘খরচ’ পাতায়">
        <ul className="flex flex-wrap gap-2">
          {counts.map((p) => (
            <li key={p.name} className="rounded-full border border-line bg-canvas px-3 py-1.5 text-sm">
              <span className="font-semibold text-navy">{p.name}</span> <span className="tabular-nums text-muted">{p.done}/{p.total}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

export type MyToiletTurn = { id: string; date: string; toilet: string; status: string; approved: boolean };

export function MemberToiletView({ turns, today, members, suggest, pending, fineByMonth = {}, rejected = {}, swaps = [] }: { turns: MyToiletTurn[]; today: string; members: { id: string; name: string }[]; suggest: string[]; pending: string[]; fineByMonth?: Record<string, number>; rejected?: Record<string, string | null>; swaps?: Swap[] }) {
  const late = turns.filter((d) => d.status === "missed" || (d.status === "assigned" && d.date < today));
  const next = turns.find((d) => d.status === "assigned" && d.date >= today);
  return (
    <>
      <StatGrid cols={3}>
        <Stat label="পরের পালা" value={next ? dateBn(next.date) : "নেই"} icon={Sparkles} tone="strong" hint={next ? `টয়লেট ${next.toilet.slice(2)}` : undefined} />
        <Stat label="করেছি" value={`${turns.filter((d) => d.status === "done").length} টি`} icon={CheckCircle2} tone="credit" />
        <Stat label="এখনো করিনি" value={`${late.length} টি`} icon={TriangleAlert} tone={late.length ? "due" : "plain"} />
      </StatGrid>

      <Card title="আমার টয়লেট পরিষ্কারের পালা" description="সম্পন্ন জানানো বা মিস হলে নতুন তারিখের আবেদন ‘আমার হিসাব’ থেকে" flush>
        {turns.length ? (
          <ul className="divide-y divide-line">
            {turns.map((d) => {
              const behind = d.status === "missed" || (d.status === "assigned" && d.date < today);
              return (
                <li key={d.id} className={`flex flex-wrap items-center gap-3 px-5 py-3 text-sm ${behind ? "bg-danger/5" : d === next ? "bg-emerald/5" : ""}`}>
                  <span className={`flex size-9 items-center justify-center rounded-lg ${behind ? "bg-danger/10 text-danger" : "bg-navy/5 text-navy"}`}><Sparkles className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-navy">{dateBn(d.date, true)}</span>
                    <span className="block text-xs text-muted">টয়লেট {d.toilet.slice(2)}</span>
                    {behind && fineByMonth[d.date.slice(0, 7)] ? (
                      <span className="mt-0.5 block text-xs font-bold text-danger">জরিমানা হয়েছে: {taka(fineByMonth[d.date.slice(0, 7)])}</span>
                    ) : null}
                    {d.id in rejected && !pending.includes(d.id) && (
                      <span className="mt-1 block rounded-lg bg-danger/5 px-2 py-1 text-xs text-danger">আবেদন গ্রহণ করা হয়নি{rejected[d.id] ? `: ${rejected[d.id]}` : ""}</span>
                    )}
                  </span>
                  <span className="flex flex-col items-end gap-1 text-right">
                    {d.status === "done" ? (d.approved ? <Badge tone="ok">সম্পন্ন</Badge> : <Badge tone="warn">অনুমোদনের অপেক্ষায়</Badge>)
                      : behind ? <Badge tone="due">{dateBn(d.date)} তারিখে ছিল — এখনো করেননি</Badge>
                      : d.date === today ? <Badge tone="ink">আজ</Badge>
                      : <Badge tone="muted">সামনে</Badge>}
                    {(d.status === "assigned" || d.status === "missed") && (
                      pending.includes(d.id)
                        ? <Badge tone="warn">আবেদন অপেক্ষায়</Badge>
                        : <MakeupButton kind="cleaning" dutyId={d.id} label={`টয়লেট ${d.toilet.slice(2)}, ${dateBn(d.date, true)}`} today={today} members={members} swaps={swaps} suggest={suggest.filter((x) => x !== d.date)} upcoming={!behind} />
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="p-5"><Empty icon={Sparkles} title="এ মাসে ও সামনে আপনার কোনো পালা নেই" /></div>
        )}
        {late.length > 0 && (
          <p className="border-t border-line px-5 py-3 text-sm">
            ‘আবেদন করুন’ চেপে জানান কে আপনার হয়ে করেছেন বা করবেন আর আপনি কবে করবেন — অনুমোদন পেলে জরিমানা মাফ হবে। সম্পন্ন জানাতে <Link href="/dashboard/me" className="font-semibold text-emerald-600 underline underline-offset-4">আমার হিসাব</Link>।
          </p>
        )}
      </Card>
    </>
  );
}
