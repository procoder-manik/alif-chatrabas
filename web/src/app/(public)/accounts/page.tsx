import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Coins, Gavel, Lock, Receipt, Scale, ShoppingBasket, UtensilsCrossed, Wallet, Zap } from "lucide-react";
import { BillCopyButton } from "@/components/bill-copy";
import { Loading } from "@/components/loading";
import { getAccounts } from "@/lib/data/accounts";
import { getViewer, resolveMonth } from "@/lib/data/viewer";
import { dateBn, monthBn, qty, taka } from "@/lib/format";
import { publicUrl } from "@/lib/media";
import { Tabs } from "./tabs";
import { PrintSheet } from "@/components/print-sheet";

export const metadata: Metadata = { title: "খরচের হিসাব" };

const shiftMonth = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m - 1 + d, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
};

async function AccountsContent({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  // members only: signs visitors in, and sends logins not yet approved to /pending
  const [{ m }] = await Promise.all([searchParams, getViewer()]);
  const { period, year, month } = await resolveMonth(m);

  const nav = (
    <nav aria-label="মাস" className="flex items-center gap-1 rounded-full border border-white bg-white p-1 shadow-[var(--shadow-soft)]">
      <Link href={`/accounts?m=${shiftMonth(year, month, -1)}`} className="flex size-9 items-center justify-center rounded-full text-ink-soft hover:bg-brand-50" aria-label="আগের মাস"><ChevronLeft className="size-4" /></Link>
      <span className="min-w-32 px-2 text-center text-sm font-semibold text-ink">{monthBn(month)} {year}</span>
      <Link href={`/accounts?m=${shiftMonth(year, month, 1)}`} className="flex size-9 items-center justify-center rounded-full text-ink-soft hover:bg-brand-50" aria-label="পরের মাস"><ChevronRight className="size-4" /></Link>
    </nav>
  );
  const head = (
    <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
      <div>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-600"><Lock className="size-3.5" /> শুধু সদস্যদের জন্য</p>
        <h1 className="display mt-1 text-4xl font-extrabold text-ink sm:text-5xl">খরচের হিসাব</h1>
        <p className="mt-2 text-ink-soft">মাসের সব খরচ, কে কত পাবে বা দিবে, জরিমানা — খাতার মতো, সবার জন্য খোলা।</p>
      </div>
      {nav}
    </div>
  );
  if (!period) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-10">
        {head}
        <p className="mt-8 rounded-[1.5rem] border border-dashed border-line bg-white/70 px-6 py-10 text-center text-muted">{monthBn(month)} {year} মাসের খাতা খোলা হয়নি।</p>
      </main>
    );
  }

  const a = await getAccounts(period);
  const s = a.sheet;
  const byCat = new Map<string, number>();
  for (const e of a.expenses) byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount);
  const cats = [...byCat.entries()].sort((x, y) => y[1] - x[1]);
  const electricity = a.expenses.filter((e) => e.code === "electricity");
  const finesTotal = a.fines.reduce((t, f) => t + f.amount, 0);
  const owe = s.members.filter((x) => x.closing < 0);
  const get = s.members.filter((x) => x.closing > 0);
  const totalSpend = s.totalMarket + s.totalExtra;
  const maxTrend = Math.max(1, ...a.trend.map((t) => t.market + t.extra));
  const maxCat = Math.max(1, ...cats.map(([, v]) => v));

  const summary = (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Tile tone="tex-blue" icon={Wallet} label="মাসের মোট খরচ" value={taka(totalSpend)} hint="বাজার + অতিরিক্ত খরচ" />
        <Tile tone="tex-indigo" icon={ShoppingBasket} label="বাজার (মিল খরচ)" value={taka(s.totalMarket)} hint={`${a.market.filter((d) => d.amount != null).length}টি বাজার`} />
        <Tile tone="tex-cyan" icon={Scale} label="মিল রেট" value={taka(s.mealRate)} hint={`মোট ${qty(s.totalMeals)} মিল`} />
        <Tile tone="tex-green" icon={Coins} label="মোট জমা" value={taka(a.deposits)} hint={`${s.memberCount} জন সদস্য`} />
        <Tile icon={Receipt} label="অতিরিক্ত খরচ" value={taka(s.totalExtra)} hint={`জনপ্রতি ${taka(s.extraPerMember)}`} />
        <Tile icon={Zap} label="বিদ্যুৎ বিল" value={electricity.length ? taka(electricity.reduce((t, e) => t + e.amount, 0)) : "—"} hint={electricity[0] ? (electricity[0].status === "paid" ? "পরিশোধিত" : "এখনো বাকি") : "যোগ হয়নি"} />
        <Tile icon={Gavel} label="জরিমানা" value={taka(finesTotal)} hint={`${a.fines.length}টি`} />
        <Tile icon={UtensilsCrossed} label="টাকা দিবে / পাবে" value={`${owe.length} / ${get.length} জন`} hint={`বকেয়া ${taka(owe.reduce((t, x) => t - x.closing, 0))}`} />
      </div>
      {period.status !== "closed" && <p className="rounded-xl bg-amber/10 px-4 py-3 text-sm text-amber-800">মাস এখনো চলছে — রেট ও ব্যালেন্স চূড়ান্ত নয়, মাস শেষে মিল ম্যানেজার হিসাব বন্ধ করলে চূড়ান্ত হবে।</p>}
    </div>
  );

  const khata = (
    <Panel title={`${monthBn(month)} ${year}-এর খাতা`} note="সবুজ = পাবে, লাল = দিবে">
      <div className="scroll-x">
        <table className="w-full min-w-[60rem] border-separate border-spacing-0 text-right text-sm tabular-nums">
          <thead>
            <tr className="text-xs text-muted">
              {["নাম", "আগের", "জমা", "মিল", "বিলযোগ্য", "গেস্ট", "মিল খরচ", "অতিরিক্ত", "জরিমানা", "অন্যান্য", "মোট খরচ", "ব্যালেন্স"].map((c, i) => (
                <th key={c} className={`border-b-2 border-brand/30 bg-brand-50 px-3 py-2.5 font-semibold ${i === 0 ? "sticky left-0 z-10 text-left" : ""}`}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.members.map((x, i) => (
              <tr key={x.id} className={i % 2 ? "bg-canvas/60" : "bg-white"}>
                <th scope="row" className={`sticky left-0 z-10 border-b border-line px-3 py-2.5 text-left font-semibold text-ink ${i % 2 ? "bg-[#f6f8fc]" : "bg-white"}`}>{x.name}</th>
                <td className="border-b border-line px-3 py-2.5">{taka(x.opening)}</td>
                <td className="border-b border-line px-3 py-2.5 text-emerald-600">{taka(x.deposits)}</td>
                <td className="border-b border-line px-3 py-2.5">{qty(x.ownMeals)}</td>
                <td className="border-b border-line px-3 py-2.5">{qty(x.billableMeals)}</td>
                <td className="border-b border-line px-3 py-2.5">{x.guestMeals ? qty(x.guestMeals) : "—"}</td>
                <td className="border-b border-line px-3 py-2.5">{taka(x.mealCost + x.guestCost)}</td>
                <td className="border-b border-line px-3 py-2.5">{taka(x.extraShare)}</td>
                <td className={`border-b border-line px-3 py-2.5 ${x.fines ? "text-danger" : ""}`}>{x.fines ? taka(x.fines) : "—"}</td>
                <td className="border-b border-line px-3 py-2.5">{x.otherCharges + x.roomRent ? taka(x.otherCharges + x.roomRent) : "—"}</td>
                <td className="border-b border-line px-3 py-2.5 font-semibold text-ink">{taka(x.totalCost)}</td>
                <td className={`border-b border-line px-3 py-2.5 font-bold ${x.closing < 0 ? "text-danger" : "text-emerald-600"}`}>
                  {x.closing < 0 ? `দিবে ${taka(-x.closing)}` : x.closing > 0 ? `পাবে ${taka(x.closing)}` : "শোধ"}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold text-ink">
              <th className="sticky left-0 z-10 bg-brand-50 px-3 py-3 text-left">মোট</th>
              <td className="bg-brand-50 px-3 py-3">{taka(s.members.reduce((t, x) => t + x.opening, 0))}</td>
              <td className="bg-brand-50 px-3 py-3 text-emerald-600">{taka(a.deposits)}</td>
              <td className="bg-brand-50 px-3 py-3">{qty(s.members.reduce((t, x) => t + x.ownMeals, 0))}</td>
              <td className="bg-brand-50 px-3 py-3">{qty(s.totalMeals)}</td>
              <td className="bg-brand-50 px-3 py-3" />
              <td className="bg-brand-50 px-3 py-3">{taka(s.members.reduce((t, x) => t + x.mealCost + x.guestCost, 0))}</td>
              <td className="bg-brand-50 px-3 py-3">{taka(s.members.reduce((t, x) => t + x.extraShare, 0))}</td>
              <td className="bg-brand-50 px-3 py-3">{taka(finesTotal)}</td>
              <td className="bg-brand-50 px-3 py-3" />
              <td className="bg-brand-50 px-3 py-3">{taka(s.members.reduce((t, x) => t + x.totalCost, 0))}</td>
              <td className="bg-brand-50 px-3 py-3" />
            </tr>
          </tfoot>
        </table>
      </div>
    </Panel>
  );

  const expensesPanel = (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
      <Panel title="খাত অনুযায়ী খরচ" note={`মোট ${taka(s.totalExtra)} — সবার মধ্যে সমান ভাগ`}>
        {cats.length ? (
          <ul className="space-y-3 p-5">
            {cats.map(([name, v]) => (
              <li key={name}>
                <p className="flex justify-between text-sm"><span className="font-medium text-ink">{name}</span><span className="font-semibold tabular-nums">{taka(v)}</span></p>
                <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-canvas">
                  <span className="block h-full rounded-full bg-[linear-gradient(90deg,#2563eb,#22d3ee)]" style={{ width: `${(v / maxCat) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        ) : <EmptyLine>এ মাসে অতিরিক্ত খরচ লেখা হয়নি।</EmptyLine>}
      </Panel>
      <Panel title="সব খরচ, একে একে">
        {a.expenses.length ? (
          <ul className="divide-y divide-line">
            {a.expenses.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{e.category}</span>
                  <span className="block text-xs text-muted">{dateBn(e.date)}{e.description && ` · ${e.description}`} · {e.status === "paid" ? "পরিশোধিত" : "বাকি"}</span>
                </span>
                {e.image && <BillCopyButton url={publicUrl("bills", e.image)} title={`${e.category} — ${dateBn(e.date)}`} label="কপি" className="btn-outline h-8 px-3 text-xs" />}
                <span className="font-bold tabular-nums text-ink">{taka(e.amount)}</span>
              </li>
            ))}
          </ul>
        ) : <EmptyLine>কোনো খরচ নেই।</EmptyLine>}
      </Panel>
    </div>
  );

  const marketPanel = (
    <Panel title="বাজারের তালিকা" note={`মোট ${taka(s.totalMarket)}`}>
      {a.market.length ? (
        <ul className="divide-y divide-line">
          {a.market.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
              <span className="w-28 font-semibold text-ink">{dateBn(d.date)}</span>
              <span className="min-w-0 flex-1 text-ink-soft">{d.shoppers.join(", ") || "—"}</span>
              <span className={`font-bold tabular-nums ${d.amount == null ? "text-muted" : "text-ink"}`}>{d.amount == null ? (d.status === "planned" ? "হয়নি" : "—") : taka(d.amount)}</span>
            </li>
          ))}
        </ul>
      ) : <EmptyLine>বাজারের তালিকা নেই।</EmptyLine>}
    </Panel>
  );

  const finesPanel = (
    <Panel title="জরিমানা" note={`মোট ${taka(finesTotal)}`}>
      {a.fines.length ? (
        <ul className="divide-y divide-line">
          {a.fines.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">{f.name}</span>
                <span className="block text-xs text-muted">{dateBn(f.date)} · {f.reason}</span>
              </span>
              <span className="font-bold tabular-nums text-danger">{taka(f.amount)}</span>
            </li>
          ))}
        </ul>
      ) : <EmptyLine>এ মাসে কোনো জরিমানা নেই।</EmptyLine>}
    </Panel>
  );

  const rentPaid = a.rent.filter((r) => r.isPaid).length;
  const rentPanel = (
    <Panel title={`${monthBn(month)} ${year}-এর রুম ভাড়া`} note={a.rent.length ? `${rentPaid} / ${a.rent.length} জন দিয়েছেন` : undefined}>
      {a.rent.length ? (
        <div className="scroll-x">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead>
              <tr className="bg-brand-50 text-xs text-muted">
                <th className="px-5 py-3 font-semibold">নাম</th>
                <th className="px-5 py-3 font-semibold">কীভাবে দেন</th>
                <th className="px-5 py-3 font-semibold">অবস্থা</th>
                <th className="px-5 py-3 font-semibold">কবে দিয়েছেন</th>
              </tr>
            </thead>
            <tbody>
              {a.rent.map((r) => (
                <tr key={r.name} className="border-t border-line">
                  <th scope="row" className="px-5 py-3 font-semibold text-ink">{r.name}</th>
                  <td className="px-5 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${r.mode === "advance" ? "bg-brand-50 text-brand-600" : "bg-canvas text-ink-soft"}`}>{r.mode === "advance" ? "অগ্রিম" : "মাস শেষে"}</span></td>
                  <td className="px-5 py-3">
                    <span className="flex flex-wrap gap-1.5">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${r.isPaid ? "bg-emerald/10 text-emerald-600" : "bg-danger/10 text-danger"}`}>{r.isPaid ? "✓ পরিশোধিত" : r.hasDue ? "বাকি (লেখা আছে)" : "বাকি"}</span>
                      {r.arrears > 0 && <span className="rounded-full bg-danger/10 px-2.5 py-1 text-xs font-semibold text-danger">আগের {r.arrears} মাস বকেয়া</span>}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-ink-soft">{r.paidOn ? dateBn(r.paidOn) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyLine>এ মাসের রুম ভাড়ার হিসাব এখনো রাখা হয়নি।</EmptyLine>}
    </Panel>
  );

  const trendPanel = (
    <Panel title="মাসভিত্তিক মোট খরচ" note="বাজার (নীল) + অতিরিক্ত খরচ (সবুজ)">
      {a.trend.length ? (
        <ul className="flex h-60 items-end gap-2 p-5 sm:gap-4" aria-label="মাসভিত্তিক খরচ">
          {a.trend.map((t) => {
            const total = t.market + t.extra;
            return (
              <li key={`${t.year}-${t.month}`} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${monthBn(t.month)} ${t.year}: বাজার ${taka(t.market)}, অতিরিক্ত ${taka(t.extra)}`}>
                <span className="text-[0.65rem] font-semibold tabular-nums text-ink-soft">{taka(total)}</span>
                <span className="flex w-full max-w-12 flex-col overflow-hidden rounded-t-xl" style={{ height: `${Math.max(4, (total / maxTrend) * 100)}%` }}>
                  <span className="bg-emerald" style={{ flex: t.extra || 0.0001 }} />
                  <span className="bg-[linear-gradient(180deg,#22d3ee,#2563eb)]" style={{ flex: t.market || 0.0001 }} />
                </span>
                <span className={`text-xs ${t.year === year && t.month === month ? "font-bold text-brand-600" : "text-muted"}`}>{monthBn(t.month).slice(0, 3)}</span>
              </li>
            );
          })}
        </ul>
      ) : <EmptyLine>এখনো তুলনা করার মতো মাস নেই।</EmptyLine>}
    </Panel>
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-10">
      {head}
      <div className="mt-8">
        <Tabs
          print={`hisab-${year}-${String(month).padStart(2, "0")}`}
          tabs={(
            [
              ["summary", "সারসংক্ষেপ", summary],
              ["khata", "খাতা (সবার হিসাব)", khata],
              ["expenses", "খাত অনুযায়ী খরচ", expensesPanel],
              ["market", "বাজার", marketPanel],
              ["fines", "জরিমানা", finesPanel],
              ["rent", "রুম ভাড়া", rentPanel],
              ["trend", "মাসভিত্তিক", trendPanel],
            ] as const
          ).map(([key, label, content]) => ({
            key,
            label,
            content: (
              <PrintSheet id={`print-${key}`} title={`খরচের হিসাব — ${label}`} subtitle={`${monthBn(month)} ${year}`}>
                {content}
              </PrintSheet>
            ),
          }))}
        />
      </div>
    </main>
  );
}

function Tile({ icon: Icon, label, value, hint, tone }: { icon: typeof Wallet; label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className={`rounded-[1.5rem] p-4 sm:p-5 ${tone ? `tex ${tone}` : "border border-white bg-white shadow-[var(--shadow-soft)]"}`}>
      <p className={`flex items-center gap-2 text-sm font-medium ${tone ? "text-white/90" : "text-ink-soft"}`}>
        <span className={`flex size-8 items-center justify-center rounded-full ${tone ? "bg-white/20 ring-1 ring-white/30" : "bg-navy text-white"}`}><Icon className="size-4" /></span>
        {label}
      </p>
      <p className={`display mt-3 text-2xl font-bold tabular-nums sm:text-3xl ${tone ? "" : "text-ink"}`}>{value}</p>
      {hint && <p className={`mt-1 text-xs ${tone ? "text-white/80" : "text-muted"}`}>{hint}</p>}
    </div>
  );
}

function Panel({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-[1.5rem] border border-white bg-white shadow-[var(--shadow-soft)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-4">
        <h2 className="display text-lg font-bold text-ink">{title}</h2>
        {note && <p className="text-xs text-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function EmptyLine({ children }: { children: React.ReactNode }) {
  return <p className="px-5 py-8 text-center text-sm text-muted">{children}</p>;
}

export default function AccountsPage(props: Parameters<typeof AccountsContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <AccountsContent {...props} />
    </Suspense>
  );
}
