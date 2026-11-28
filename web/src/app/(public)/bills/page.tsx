import { Suspense } from "react";
import type { Metadata } from "next";
import { CheckCircle2, Clock3, TrendingDown, TrendingUp, Zap } from "lucide-react";
import { BillCopyButton } from "@/components/bill-copy";
import { Loading } from "@/components/loading";
import { getBills } from "@/lib/data/public";
import { dateBn, monthBn, taka } from "@/lib/format";
import { publicUrl } from "@/lib/media";

export const metadata: Metadata = { title: "বিদ্যুৎ বিল" };

async function BillsContent() {
  const bills = await getBills();
  const upcoming = bills.find((b) => b.status === "unpaid") ?? null;
  const latest = bills[0] ?? null;
  const paid = bills.filter((b) => b.status === "paid");
  const avg = paid.length ? paid.reduce((s, b) => s + b.amount, 0) / paid.length : null;
  const unpaidTotal = bills.filter((b) => b.status === "unpaid").reduce((s, b) => s + b.amount, 0);
  const max = Math.max(1, ...bills.map((b) => b.amount));
  const chart = [...bills].slice(0, 12).reverse();

  return (
    <main className="mx-auto max-w-7xl px-4 py-12">
      <p className="text-sm font-semibold text-brand-600">হিসাব</p>
      <h1 className="display mt-1 text-4xl font-extrabold text-ink sm:text-5xl">বিদ্যুৎ বিল</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-soft">প্রতি মাসের বিল কত এসেছে, পরিশোধ হয়েছে কি না, আর সামনের বিল কত — সব এখানে। বিলের কপি থাকলে বোতামে চাপলেই দেখা যাবে।</p>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.2fr_1fr_1fr]">
        <div className="tex tex-blue rounded-[1.75rem] p-6">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 font-medium text-white/90"><Zap className="size-5" /> {upcoming ? "সামনের বিল (বাকি)" : "সর্বশেষ বিল"}</p>
            {(upcoming ?? latest) && <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold ring-1 ring-white/30">{monthBn((upcoming ?? latest)!.month)} {(upcoming ?? latest)!.year}</span>}
          </div>
          {upcoming ?? latest ? (
            <>
              <p className="display mt-6 text-5xl font-bold">{taka((upcoming ?? latest)!.amount)}</p>
              <p className="mt-2 text-white/85">
                {upcoming ? (upcoming.dueDate ? `শেষ তারিখ ${dateBn(upcoming.dueDate, true)}` : "শেষ তারিখ দেওয়া হয়নি") : `পরিশোধ হয়েছে${latest!.paidOn ? ` ${dateBn(latest!.paidOn)}` : ""}`}
              </p>
              <div className="mt-6">
                <BillCopyButton
                  url={publicUrl("bills", (upcoming ?? latest)!.image)}
                  title={`বিদ্যুৎ বিল — ${monthBn((upcoming ?? latest)!.month)} ${(upcoming ?? latest)!.year}`}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-brand-600 hover:bg-brand-50"
                />
              </div>
            </>
          ) : (
            <p className="mt-6 text-white/85">এখনো কোনো বিল যোগ করা হয়নি।</p>
          )}
        </div>
        <Summary icon={Clock3} label="মোট বাকি" value={taka(unpaidTotal)} tone={unpaidTotal > 0 ? "text-danger" : "text-emerald-600"} hint={unpaidTotal > 0 ? "এখনো পরিশোধ হয়নি" : "কোনো বিল বাকি নেই"} />
        <Summary icon={avg && latest && latest.amount > avg ? TrendingUp : TrendingDown} label="গড় মাসিক বিল" value={avg == null ? "—" : taka(Math.round(avg))} hint={`${paid.length} মাসের পরিশোধিত বিল থেকে`} />
      </div>

      {chart.length > 1 && (
        <section className="mt-8 rounded-[1.75rem] border border-white bg-white p-6 shadow-[var(--shadow-soft)]">
          <h2 className="display text-xl font-bold text-ink">মাসভিত্তিক বিল</h2>
          <ul className="mt-6 flex h-48 items-end gap-2 sm:gap-4" aria-label="মাসভিত্তিক বিলের চার্ট">
            {chart.map((b) => (
              <li key={b.id} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="text-[0.7rem] font-semibold text-ink-soft tabular-nums">{taka(b.amount)}</span>
                <span
                  className={`w-full max-w-12 rounded-t-xl ${b.status === "paid" ? "bg-[linear-gradient(180deg,#22d3ee,#2563eb)]" : "bg-[repeating-linear-gradient(135deg,#fca5a5_0_6px,#ef4444_6px_12px)]"}`}
                  style={{ height: `${Math.max(6, (b.amount / max) * 100)}%` }}
                  title={`${monthBn(b.month)} ${b.year}: ${taka(b.amount)}`}
                />
                <span className="text-xs text-muted">{monthBn(b.month).slice(0, 3)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-brand" /> পরিশোধিত</span>
            <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-danger" /> বাকি</span>
          </p>
        </section>
      )}

      <section className="mt-8 overflow-hidden rounded-[1.75rem] border border-white bg-white shadow-[var(--shadow-soft)]">
        <h2 className="display border-b border-line px-6 py-4 text-xl font-bold text-ink">আগের সব বিল</h2>
        {bills.length ? (
          <ul className="divide-y divide-line">
            {bills.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-4 px-6 py-4">
                <span className={`flex size-11 items-center justify-center rounded-full ${b.status === "paid" ? "bg-emerald/10 text-emerald-600" : "bg-danger/10 text-danger"}`}>
                  {b.status === "paid" ? <CheckCircle2 className="size-5" /> : <Clock3 className="size-5" />}
                </span>
                <div className="min-w-32 flex-1">
                  <p className="font-semibold text-ink">{monthBn(b.month)} {b.year}</p>
                  <p className="text-sm text-muted">
                    {b.status === "paid" ? `পরিশোধ ${b.paidOn ? dateBn(b.paidOn) : ""}` : b.dueDate ? `শেষ তারিখ ${dateBn(b.dueDate)}` : "বাকি"}
                    {b.description && ` · ${b.description}`}
                  </p>
                </div>
                <p className="display text-xl font-bold tabular-nums text-ink">{taka(b.amount)}</p>
                <BillCopyButton url={publicUrl("bills", b.image)} title={`বিদ্যুৎ বিল — ${monthBn(b.month)} ${b.year}`} label="কপি" className="btn-outline h-9 px-3 text-sm" />
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-6 py-10 text-center text-muted">এখনো কোনো বিল যোগ করা হয়নি।</p>
        )}
      </section>
    </main>
  );
}

function Summary({ icon: Icon, label, value, hint, tone = "text-ink" }: { icon: typeof Zap; label: string; value: string; hint: string; tone?: string }) {
  return (
    <div className="rounded-[1.75rem] border border-white bg-white p-6 shadow-[var(--shadow-soft)]">
      <p className="flex items-center gap-3 font-medium text-ink-soft">
        <span className="flex size-10 items-center justify-center rounded-full bg-navy text-white"><Icon className="size-[1.1rem]" /></span>
        {label}
      </p>
      <p className={`display mt-6 text-4xl font-bold tabular-nums ${tone}`}>{value}</p>
      <p className="mt-2 text-sm text-muted">{hint}</p>
    </div>
  );
}

export default function BillsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <BillsContent />
    </Suspense>
  );
}
