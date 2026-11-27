import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { DemoBanner } from "@/components/site-header";
import { getHomeData, type Duty } from "@/lib/data/public";
import { dateBn, qty, taka, todayBD } from "@/lib/format";

async function HomePageContent() {
  const data = await getHomeData();
  const today = todayBD();
  const todayMarket = data.market.find((m) => m.date === today);
  const weeks = groupDuties(data.duties);
  const nextWeek = weeks.find((w) => w.date >= today);

  return (
    <main>
      {data.demo && <DemoBanner />}
      {data.notices.length > 0 && <Ticker items={data.notices.map((n) => n.titleBn)} />}

      <section className="mx-auto grid max-w-6xl gap-10 px-4 pt-10 sm:pt-16 lg:grid-cols-[1fr_minmax(0,30rem)] lg:items-start">
        <div className="lg:pt-6">
          <h1 className="display text-6xl font-extrabold text-ink sm:text-8xl">আলিফ ছাত্রাবাস</h1>
          <p className="mt-4 text-lg text-muted">মির্জাপুর, দিনাজপুর</p>
          <p className="mt-6 max-w-[34rem] text-xl leading-relaxed">
            {data.stats.activeMembers} জন ছাত্রের মেস। কে কবে মিল খেল, কার বাজার, কোন সপ্তাহে কে টয়লেট পরিষ্কার করবে
            আর মাস শেষে কে কত পাবে বা দিবে — খাতার সব হিসাব এখন এখানে।
          </p>
          <p className="mt-6 text-base text-ink-soft">
            মেসে সিট খালি আছে কি না জানতে{" "}
            <a href="/contact" className="font-semibold text-ink underline decoration-margin decoration-2 underline-offset-4">
              যোগাযোগ করুন
            </a>
            ।
          </p>
        </div>

        <TodayKhata
          date={today}
          lunch={data.stats.todayLunch}
          night={data.stats.todayNight}
          shoppers={todayMarket?.shoppers ?? []}
          marketDone={todayMarket ? todayMarket.status !== "planned" : false}
          marketAmount={todayMarket?.amount ?? null}
          mealRate={data.stats.mealRate}
          cleaners={nextWeek}
        />
      </section>

      <section aria-labelledby="market-list" className="mx-auto mt-20 max-w-6xl px-4">
        <h2 id="market-list" className="display text-4xl font-bold text-ink">বাজারের তালিকা</h2>
        <p className="mt-2 text-muted">কার কোন দিন বাজার — আজকেরটা হাইলাইট করা।</p>
        {data.marketSchedule.length ? (
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.marketSchedule.map((d) => {
              const isToday = d.date === today;
              const isNext = !isToday && d.date === data.marketSchedule.find((x) => x.date > today)?.date;
              const done = d.status === "done" || d.status === "approved";
              return (
                <li
                  key={d.date}
                  className={`rounded-card border px-4 py-3 ${isToday ? "border-ink bg-ink text-white" : isNext ? "border-margin/50 bg-margin/5" : "border-rule bg-sheet"} ${d.date < today && !isToday ? "opacity-70" : ""}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{dateBn(d.date, true)}</span>
                    {isToday ? (
                      <span className="rounded bg-white/15 px-1.5 py-0.5 text-xs">আজ</span>
                    ) : isNext ? (
                      <span className="rounded bg-margin px-1.5 py-0.5 text-xs text-white">পরের বাজার</span>
                    ) : done ? (
                      <span className="text-sm text-credit">✓ সম্পন্ন</span>
                    ) : null}
                  </div>
                  <p className={`mt-1 text-lg font-bold ${isToday ? "text-white" : "text-ink"}`}>{d.shoppers.join(", ") || "—"}</p>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-6 text-muted">এ মাসের বাজারের তালিকা এখনো তৈরি হয়নি।</p>
        )}
      </section>

      <section aria-labelledby="toilet" className="mx-auto mt-20 max-w-6xl px-4">
        <h2 id="toilet" className="display text-4xl font-bold text-ink">
          টয়লেট পরিষ্কার
        </h2>
        <p className="mt-2 text-muted">প্রতি বৃহস্পতিবার তিনজন, তিনটি টয়লেট।</p>
        <div className="mt-6 overflow-x-auto rounded-card border border-rule bg-sheet">
          <table className="w-full min-w-[32rem] text-left">
            <thead className="border-b-2 border-ink/80 text-ink">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">তারিখ</th>
                {["T-1", "T-2", "T-3"].map((t) => (
                  <th key={t} scope="col" className="px-4 py-3 font-semibold">টয়লেট {t.slice(2)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => {
                const isNext = w.date === nextWeek?.date;
                return (
                  <tr key={w.date} className={`border-b border-rule last:border-0 ${isNext ? "bg-highlight/60" : ""} ${w.date < today ? "text-muted" : ""}`}>
                    <th scope="row" className="whitespace-nowrap px-4 py-3 font-medium">
                      {dateBn(w.date)}
                      {isNext && <span className="ml-2 rounded bg-ink px-1.5 py-0.5 text-xs text-white">পরের পালা</span>}
                    </th>
                    {w.names.map((d) => (
                      <td key={d.toilet} className="px-4 py-3">
                        {d.name}
                        {d.status === "done" && <span className="sr-only"> (সম্পন্ন)</span>}
                        {d.status === "done" && <span aria-hidden className="ml-1 text-credit">✓</span>}
                        {d.status === "missed" && <span className="ml-1 text-sm text-due">মিস</span>}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="month" className="mx-auto mt-20 grid max-w-6xl gap-10 px-4 md:grid-cols-2">
        <div>
          <h2 id="month" className="display text-4xl font-bold text-ink">
            এই মাসের হিসাব
          </h2>
          <dl className="mt-6 divide-y divide-rule border-y border-rule text-lg">
            <Row bn="সক্রিয় সদস্য" value={`${data.stats.activeMembers} জন`} />
            <Row bn="এ পর্যন্ত মোট মিল" value={qty(data.stats.monthMeals)} />
            <Row bn="এ পর্যন্ত বাজার খরচ" value={taka(data.stats.monthMarket)} />
            <Row bn="চলতি মিল রেট" value={data.stats.mealRate == null ? "—" : taka(data.stats.mealRate)} />
          </dl>
          <p className="mt-3 text-sm text-muted">মাস শেষ হলে মিল ম্যানেজার হিসাব Close করবেন, তখন রেট চূড়ান্ত হবে।</p>
        </div>

        <div>
          <h2 className="display text-4xl font-bold text-ink">
            বিদ্যুৎ বিল
          </h2>
          {data.bill ? (
            <div className="mt-6 border-y border-rule py-4">
              <p className="display text-5xl font-bold">{taka(data.bill.amount)}</p>
              <p className="mt-3 text-lg">
                {data.bill.status === "paid" ? (
                  <span className="font-semibold text-credit">পরিশোধিত {data.bill.paidOn && `(${dateBn(data.bill.paidOn)})`}</span>
                ) : (
                  <span className="font-semibold text-due">
                    অপরিশোধিত{data.bill.dueDate && ` — শেষ তারিখ ${dateBn(data.bill.dueDate)}`}
                  </span>
                )}
              </p>
            </div>
          ) : (
            <p className="mt-6 text-muted">এ মাসের বিল এখনো যোগ করা হয়নি।</p>
          )}
        </div>
      </section>
    </main>
  );
}

function Row({ bn, value }: { bn: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt>
        {bn}
      </dt>
      <dd className="font-semibold tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function TodayKhata(props: {
  date: string;
  lunch: number;
  night: number;
  shoppers: string[];
  marketDone: boolean;
  marketAmount: number | null;
  mealRate: number | null;
  cleaners?: { date: string; names: Duty[] };
}) {
  const lines: { label: string; value: React.ReactNode }[] = [
    { label: "দুপুরের মিল", value: `${qty(props.lunch)} জন` },
    { label: "রাত ও সকালের মিল", value: `${qty(props.night)} জন` },
    {
      label: "আজকের বাজার",
      value: props.shoppers.length ? props.shoppers.join(", ") : "নির্ধারিত হয়নি",
    },
    {
      label: "বাজার খরচ",
      value: props.marketDone ? taka(props.marketAmount) : "বাজার চলছে",
    },
    { label: "চলতি মিল রেট", value: props.mealRate == null ? "—" : taka(props.mealRate) },
  ];
  if (props.cleaners) {
    lines.push({
      label: `টয়লেট (${dateBn(props.cleaners.date)})`,
      value: props.cleaners.names.map((d) => d.name).join(", "),
    });
  }
  return (
    <article aria-labelledby="today" className="khata rounded-card border border-rule shadow-[0_1px_0_#d5e1f2,0_12px_30px_-18px_rgba(27,42,107,0.35)]">
      <header className="flex h-[4.5rem] items-end justify-between pb-2 pl-16 pr-5">
        <h2 id="today" className="display text-3xl font-bold text-ink">আজকের খাতা</h2>
        <p className="text-sm text-margin">{dateBn(props.date, true)}</p>
      </header>
      <dl className="pb-[2.25rem] pl-16 pr-5">
        {lines.map((l, i) => (
          <div key={l.label} className="flex h-[2.25rem] items-end justify-between gap-3 pb-1.5">
            <dt className="text-muted">
              {l.label}
            </dt>
            <dd className="ink-in truncate text-right text-lg font-semibold text-ink" style={{ animationDelay: `${150 + i * 120}ms` }}>
              {l.value}
            </dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

function Ticker({ items }: { items: string[] }) {
  const text = items.join("     ✦     ");
  return (
    <div className="overflow-hidden border-b border-rule bg-ink text-white" role="region" aria-label="নোটিশ">
      <p className="sr-only">{items.join("। ")}</p>
      <div aria-hidden className="ticker flex w-max gap-16 whitespace-nowrap py-2 text-sm">
        <span>{text}</span>
        <span>{text}</span>
      </div>
    </div>
  );
}

function groupDuties(duties: Duty[]) {
  const map = new Map<string, Duty[]>();
  for (const d of duties) map.set(d.date, [...(map.get(d.date) ?? []), d]);
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, names]) => ({ date, names: names.sort((a, b) => a.toilet.localeCompare(b.toilet)) }));
}

export default function HomePage() {
  return (
    <Suspense fallback={<Loading />}>
      <HomePageContent />
    </Suspense>
  );
}
