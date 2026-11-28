import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight, CalendarClock, CheckCircle2, Clock3, Images, Moon, Scale, ShoppingBasket, Sparkles, Sun,
  TrendingUp, Users, UtensilsCrossed, XCircle, Zap,
} from "lucide-react";
import { BillCopyButton } from "@/components/bill-copy";
import { Loading } from "@/components/loading";
import { RentBoard } from "./rent-board";
import { DemoBanner } from "@/components/site-header";
import { GALLERY_CATEGORIES, getPublicAlbums } from "@/lib/data/gallery";
import { getBills, getHomeData, getLeaders, type Duty, type MarketSlot } from "@/lib/data/public";
import { dateBn, monthBn, qty, taka } from "@/lib/format";
import { publicUrl } from "@/lib/media";

const shift = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

async function HomePageContent() {
  const [data, bills, leaders, albums] = await Promise.all([getHomeData(), getBills(), getLeaders(), getPublicAlbums()]);
  const today = data.today;
  const todayMarket = data.market.find((m) => m.date === today);
  const weeks = groupDuties(data.duties);
  const nextWeek = weeks.find((w) => w.date >= today);
  const otherWeeks = weeks.filter((w) => w !== nextWeek).slice(-5);
  const bill = bills[0] ?? null;
  const mealManager = leaders.find((l) => l.role === "meal_manager");
  const slot = (d: string) => data.marketSchedule.find((m) => m.date === d);
  const days = [
    { key: "yesterday", label: "গতকাল", date: shift(today, -1) },
    { key: "today", label: "আজ", date: today },
    { key: "tomorrow", label: "আগামীকাল", date: shift(today, 1) },
  ];

  return (
    <main>
      {data.demo && <DemoBanner />}
      {data.notices.length > 0 && <Ticker items={data.notices.map((n) => n.titleBn)} />}

      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_60%_at_85%_10%,rgb(34_211_238/0.18),transparent_70%),radial-gradient(45%_55%_at_0%_30%,rgb(37_99_235/0.14),transparent_70%)]" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 pb-6 pt-10 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white bg-white/80 px-3.5 py-1.5 text-sm font-medium text-brand-600 shadow-[var(--shadow-soft)]">
              <span className="size-2 rounded-full bg-emerald shadow-[0_0_0_4px_rgb(16_185_129/0.2)]" /> মির্জাপুর, দিনাজপুর
            </span>
            <h1 className="display mt-5 text-5xl font-extrabold leading-[1.05] text-ink sm:text-7xl">
              আলিফ <span className="bg-[linear-gradient(120deg,#2563eb,#06b6d4)] bg-clip-text text-transparent">ছাত্রাবাস</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">
              {data.stats.activeMembers} জন ছাত্রের মেস। কে কবে মিল খেল, কার বাজার, কোন সপ্তাহে কে টয়লেট পরিষ্কার করবে আর মাস শেষে কে কত পাবে বা দিবে —
              খাতার সব হিসাব এখন এখানে, সবার চোখের সামনে।
            </p>
            <div className="mt-7 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              <Link href="/dashboard" className="btn-primary h-12 px-4 text-base sm:px-6">নিজের হিসাব দেখুন <ArrowRight className="size-4" /></Link>
              <Link href="/contact" className="btn-outline h-12 px-4 text-base sm:px-6">সিটের খোঁজ নিন</Link>
            </div>
            <dl className="mt-9 grid max-w-lg grid-cols-3 gap-3">
              <MiniStat icon={Users} label="সদস্য" value={`${data.stats.activeMembers} জন`} />
              <MiniStat icon={Sun} label="আজকের মিল" value={qty(data.stats.todayLunch + data.stats.todayNight)} />
              <MiniStat icon={UtensilsCrossed} label="এ মাসে মিল" value={qty(data.stats.monthMeals)} />
            </dl>
          </div>

          <TodayCard
            date={today}
            lunch={data.stats.todayLunch}
            night={data.stats.todayNight}
            shoppers={todayMarket?.shoppers ?? slot(today)?.shoppers ?? []}
            marketDone={todayMarket ? todayMarket.status !== "planned" : false}
            marketAmount={todayMarket?.amount ?? null}
            mealRate={data.stats.mealRate}
            mealManager={mealManager?.name}
            cleaners={nextWeek}
          />
        </div>
      </section>

      {/* ---------- Market: yesterday, today, tomorrow ---------- */}
      <Section id="market" eyebrow="বাজার" title="বাজারের তালিকা" lead="গতকাল কে করেছেন, আজ কার পালা, আগামীকাল কে যাবেন।">
        <ul className="grid gap-4 md:grid-cols-3">
          {days.map((d) => (
            <MarketDay key={d.key} label={d.label} date={d.date} slot={slot(d.date)} highlight={d.key === "today"} today={today} />
          ))}
        </ul>
      </Section>

      {/* ---------- Toilet cleaning ---------- */}
      <Section id="toilet" eyebrow="পরিচ্ছন্নতা" title="টয়লেট পরিষ্কার" lead="প্রতি বৃহস্পতিবার তিনজন, তিনটি টয়লেট — পালা অনুযায়ী।">
        {nextWeek ? (
          <div className="rounded-[1.75rem] border border-white bg-white p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 font-semibold text-ink">
                <span className="flex size-9 items-center justify-center rounded-full bg-navy text-white"><CalendarClock className="size-4" /></span>
                পরের পালা — {dateBn(nextWeek.date, true)}
              </p>
              {nextWeek.date === today && <span className="rounded-full bg-amber/15 px-3 py-1 text-sm font-semibold text-amber-700">আজই</span>}
            </div>
            <ul className="mt-5 grid gap-4 sm:grid-cols-3">
              {nextWeek.names.map((d, i) => (
                <li key={d.toilet} className={`tex ${["tex-blue", "tex-indigo", "tex-green"][i % 3]} rounded-2xl p-5`}>
                  <p className="flex items-center justify-between text-sm text-white/85">
                    টয়লেট {d.toilet.slice(2)} <Sparkles className="size-4" />
                  </p>
                  <p className="display mt-6 text-2xl font-bold">{d.name}</p>
                  <p className="mt-1 text-xs text-white/80">
                    {d.status === "done" ? "✓ পরিষ্কার হয়েছে" : d.status === "missed" ? "মিস হয়েছে" : "দায়িত্বে আছেন"}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <EmptyCard>এখনো টয়লেট পরিষ্কারের পালা তৈরি হয়নি।</EmptyCard>
        )}
        {otherWeeks.length > 0 && (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {otherWeeks.map((w) => {
              const past = w.date < today;
              return (
                <li key={w.date} className={`rounded-2xl border border-white bg-white/90 p-4 shadow-[var(--shadow-soft)] ${past ? "opacity-75" : ""}`}>
                  <p className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-ink">{dateBn(w.date)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${past ? "bg-canvas text-muted" : "bg-brand-50 text-brand-600"}`}>{past ? "আগের সপ্তাহ" : "সামনে"}</span>
                  </p>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {w.names.map((d) => (
                      <li key={d.toilet} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${d.status === "done" ? "bg-emerald/10 text-emerald-600" : d.status === "missed" ? "bg-danger/10 text-danger" : "bg-canvas text-ink-soft"}`}>
                        {d.status === "done" ? <CheckCircle2 className="size-3" /> : d.status === "missed" ? <XCircle className="size-3" /> : null}
                        {d.name}
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      {/* ---------- Room rent (members only; empty for visitors) ---------- */}
      <Suspense fallback={null}>
        <RentBoard />
      </Suspense>

      {/* ---------- Month + electricity ---------- */}
      <Section id="month" eyebrow="হিসাব" title="এই মাসের হিসাব" lead="মাস শেষে মিল ম্যানেজার হিসাব বন্ধ করলে রেট চূড়ান্ত হয়।">
        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="grid gap-4 sm:grid-cols-2">
            <MonthTile tone="tex-blue" icon={Scale} label="চলতি মিল রেট" value={data.stats.mealRate == null ? "—" : taka(data.stats.mealRate)} hint="মোট বাজার ÷ মোট মিল" />
            <MonthTile tone="tex-indigo" icon={ShoppingBasket} label="এ পর্যন্ত বাজার খরচ" value={taka(data.stats.monthMarket)} hint="সম্পন্ন বাজারগুলোর মোট" />
            <MonthTile icon={UtensilsCrossed} label="এ পর্যন্ত মোট মিল" value={qty(data.stats.monthMeals)} hint="দুপুর ½ + রাত ½ = দিনে ১ মিল" />
            <MonthTile icon={TrendingUp} label="আজকের মিল" value={`${qty(data.stats.todayLunch)} + ${qty(data.stats.todayNight)}`} hint="দুপুর + রাত (জন)" />
          </div>

          <BillCard bill={bill} />
        </div>
      </Section>

      {/* ---------- Gallery teaser ---------- */}
      <Section id="gallery" eyebrow="স্মৃতি" title="গ্যালারি" lead="মেসের ফিস্ট, অনুষ্ঠান আর একসঙ্গে কাটানো মুহূর্ত।" action={<Link href="/gallery" className="btn-outline">সব অ্যালবাম <ArrowRight className="size-4" /></Link>}>
        {albums.length ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {albums.slice(0, 3).map((a) => {
              const cover = publicUrl("gallery", a.cover);
              return (
                <li key={a.id}>
                  <Link href={`/gallery/${a.id}`} className="group relative block aspect-[4/3] overflow-hidden rounded-[1.5rem] bg-navy shadow-[var(--shadow-soft)]">
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL
                      <img src={cover} alt="" loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-105" />
                    ) : (
                      <span className="tex tex-blue flex size-full items-center justify-center"><Images className="size-10" /></span>
                    )}
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-4 pt-14 text-white">
                      <span className="text-xs text-white/80">{GALLERY_CATEGORIES[a.category]} · {a.count}টি ছবি</span>
                      <span className="mt-0.5 block text-lg font-bold">{a.title}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyCard><Images className="mx-auto mb-2 size-8" />মেসের পরের অনুষ্ঠানের ছবি এখানে আসবে।</EmptyCard>
        )}
      </Section>

      {/* ---------- CTA ---------- */}
      <section className="mx-auto mt-20 max-w-7xl px-4">
        <div className="tex tex-blue flex flex-col items-start justify-between gap-6 rounded-[2rem] p-8 sm:flex-row sm:items-center sm:p-10">
          <div>
            <p className="display text-3xl font-bold">মেসে থাকতে চান?</p>
            <p className="mt-2 max-w-xl text-white/85">সিট খালি থাকলে মেস মনিটর আপনার সঙ্গে যোগাযোগ করবেন। আবেদন করতে এক মিনিট লাগে।</p>
          </div>
          <Link href="/contact" className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 font-semibold text-brand-600 shadow-lg transition hover:bg-brand-50">
            আবেদন করুন <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}

function Section({ id, eyebrow, title, lead, action, children }: { id: string; eyebrow: string; title: string; lead: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mx-auto mt-20 max-w-7xl px-4">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-brand-600">{eyebrow}</p>
          <h2 id={id} className="display mt-1 text-3xl font-extrabold text-ink sm:text-4xl">{title}</h2>
          <p className="mt-2 text-ink-soft">{lead}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function EmptyCard({ children }: { children: React.ReactNode }) {
  return <div className="rounded-[1.5rem] border border-dashed border-line bg-white/70 px-6 py-10 text-center text-muted">{children}</div>;
}

function MiniStat({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white bg-white/90 p-3.5 shadow-[var(--shadow-soft)]">
      <dt className="flex items-center gap-1.5 text-xs text-muted"><Icon className="size-3.5 text-brand" /> {label}</dt>
      <dd className="display mt-1 text-xl font-bold text-ink">{value}</dd>
    </div>
  );
}

function MonthTile({ icon: Icon, label, value, hint, tone }: { icon: typeof Users; label: string; value: string; hint: string; tone?: string }) {
  return (
    <div className={`rounded-[1.5rem] p-5 ${tone ? `tex ${tone}` : "border border-white bg-white shadow-[var(--shadow-soft)]"}`}>
      <div className="flex items-center gap-3">
        <span className={`flex size-10 items-center justify-center rounded-full ${tone ? "bg-white/20 ring-1 ring-white/30" : "bg-navy text-white"}`}>
          <Icon className="size-[1.1rem]" />
        </span>
        <p className={`font-medium ${tone ? "text-white/90" : "text-ink-soft"}`}>{label}</p>
      </div>
      <p className={`display mt-5 text-4xl font-bold tabular-nums ${tone ? "" : "text-ink"}`}>{value}</p>
      <p className={`mt-2 text-sm ${tone ? "text-white/80" : "text-muted"}`}>{hint}</p>
    </div>
  );
}

function BillCard({ bill }: { bill: Awaited<ReturnType<typeof getBills>>[number] | null }) {
  const paid = bill?.status === "paid";
  return (
    <div className="flex flex-col rounded-[1.5rem] border border-white bg-white p-5 shadow-[var(--shadow-soft)]">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-3 font-semibold text-ink">
          <span className="flex size-10 items-center justify-center rounded-full bg-navy text-white"><Zap className="size-[1.1rem]" /></span>
          বিদ্যুৎ বিল
        </p>
        {bill && (
          <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${paid ? "bg-emerald/10 text-emerald-600" : "bg-danger/10 text-danger"}`}>
            {paid ? <CheckCircle2 className="size-3.5" /> : <Clock3 className="size-3.5" />}
            {paid ? "পরিশোধিত" : "বাকি"}
          </span>
        )}
      </div>
      {bill ? (
        <>
          <p className="mt-5 text-sm text-muted">{monthBn(bill.month)} {bill.year}</p>
          <p className="display text-5xl font-bold text-ink">{taka(bill.amount)}</p>
          <p className={`mt-2 text-sm font-medium ${paid ? "text-emerald-600" : "text-danger"}`}>
            {paid ? `পরিশোধ হয়েছে${bill.paidOn ? ` ${dateBn(bill.paidOn)}` : ""}` : bill.dueDate ? `শেষ তারিখ ${dateBn(bill.dueDate, true)}` : "এখনো পরিশোধ হয়নি"}
          </p>
          <div className="mt-auto flex flex-wrap gap-2 pt-6">
            <BillCopyButton url={publicUrl("bills", bill.image)} title={`বিদ্যুৎ বিল — ${monthBn(bill.month)} ${bill.year}`} />
            <Link href="/bills" className="btn-ghost h-9">আগের বিলগুলো <ArrowRight className="size-4" /></Link>
          </div>
        </>
      ) : (
        <p className="mt-5 text-muted">এ মাসের বিল এখনো যোগ করা হয়নি।</p>
      )}
    </div>
  );
}

function MarketDay({ label, date, slot, highlight, today }: { label: string; date: string; slot?: MarketSlot; highlight: boolean; today: string }) {
  const done = slot && (slot.status === "done" || slot.status === "approved");
  const past = date < today;
  const state = !slot ? "নির্ধারিত হয়নি" : done ? "সম্পন্ন" : past ? "হিসাব বাকি" : highlight ? "আজকের বাজার" : "অপেক্ষায়";
  return (
    <li className={`rounded-[1.5rem] p-5 ${highlight ? "tex tex-blue" : "border border-white bg-white shadow-[var(--shadow-soft)]"}`}>
      <div className="flex items-center justify-between">
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${highlight ? "bg-white/20" : "bg-brand-50 text-brand-600"}`}>{label}</span>
        <ShoppingBasket className={`size-5 ${highlight ? "text-white/80" : "text-muted"}`} />
      </div>
      <p className={`mt-4 text-sm ${highlight ? "text-white/80" : "text-muted"}`}>{dateBn(date, true)}</p>
      <p className={`display mt-1 text-2xl font-bold ${highlight ? "" : "text-ink"}`}>{slot?.shoppers.length ? slot.shoppers.join(", ") : "—"}</p>
      <p className={`mt-3 inline-flex items-center gap-1 text-sm font-medium ${highlight ? "text-white/90" : done ? "text-emerald-600" : "text-muted"}`}>
        {done && <CheckCircle2 className="size-4" />} {state}
      </p>
    </li>
  );
}

function TodayCard(props: {
  date: string; lunch: number; night: number; shoppers: string[]; marketDone: boolean; marketAmount: number | null;
  mealRate: number | null; mealManager?: string; cleaners?: { date: string; names: Duty[] };
}) {
  return (
    <article aria-labelledby="today" className="tex tex-blue rounded-[2rem] p-6 sm:p-8">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-white/80">{dateBn(props.date, true)}</p>
          <h2 id="today" className="display mt-1 text-3xl font-bold">আজকের খাতা</h2>
        </div>
        <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-600 shadow-[0_6px_16px_-6px_rgb(0_0_0/0.35)]"><span className="live-dot" aria-hidden /> লাইভ</span>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Glass icon={Sun} label="দুপুরের মিল" value={`${qty(props.lunch)} জন`} />
        <Glass icon={Moon} label="রাত ও সকালের মিল" value={`${qty(props.night)} জন`} />
      </div>

      <dl className="mt-3 divide-y divide-white/15 rounded-2xl bg-white/12 px-4 ring-1 ring-white/20">
        <Line label="আজকের বাজার" value={props.shoppers.length ? props.shoppers.join(", ") : "নির্ধারিত হয়নি"} />
        <Line label="বাজার খরচ" value={props.marketDone ? taka(props.marketAmount) : "বাজার চলছে"} />
        <Line label="চলতি মিল রেট" value={props.mealRate == null ? "—" : taka(props.mealRate)} />
        {props.mealManager && <Line label="মিল ম্যানেজার" value={props.mealManager} />}
        {props.cleaners && <Line label={`টয়লেট (${dateBn(props.cleaners.date)})`} value={props.cleaners.names.map((d) => d.name).join(", ")} />}
      </dl>
    </article>
  );
}

function Glass({ icon: Icon, label, value }: { icon: typeof Sun; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/15 p-4 ring-1 ring-white/25">
      <p className="flex items-center gap-1.5 text-sm text-white/85"><Icon className="size-4" /> {label}</p>
      <p className="display mt-2 text-3xl font-bold">{value}</p>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
      <dt className="shrink-0 text-white/80">{label}</dt>
      <dd className="min-w-0 text-right font-semibold [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

function Ticker({ items }: { items: string[] }) {
  const text = items.join("     ✦     ");
  return (
    <div className="overflow-hidden bg-[linear-gradient(90deg,#1d4ed8,#2563eb,#0ea5e9)] text-white" role="region" aria-label="নোটিশ">
      <p className="sr-only">{items.join("। ")}</p>
      <div aria-hidden className="ticker flex w-max gap-16 whitespace-nowrap py-2 text-sm font-medium">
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
