import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck } from "lucide-react";
import { Loading } from "@/components/loading";
import { PrintActions } from "@/components/print-actions";
import { LogoMark } from "@/components/site-header";
import { getSiteInfo } from "@/lib/data/public";
import { getViewer, isTop } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { dateBn, monthBn, taka } from "@/lib/format";
import { publicUrl } from "@/lib/media";

export const metadata: Metadata = { title: "ভাড়ার রসিদ" };

const MODE_BN: Record<string, string> = { advance: "অগ্রিম", month_end: "মাস শেষে" };

async function ReceiptContent({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, viewer] = await Promise.all([params, getViewer()]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  if (!supabase) notFound();
  // RLS: a member sees only their own payments; admin/monitor see all
  const [{ data: p }, site] = await Promise.all([
    supabase
      .from("rent_payments")
      .select("id, year, month, amount, paid_on, note, status, voided_at, created_at, member:members!rent_payments_member_id_fkey(full_name, rent_mode), recorder:members!rent_payments_recorded_by_fkey(full_name)")
      .eq("id", id)
      .maybeSingle(),
    getSiteInfo(),
  ]);
  if (!p) notFound();
  const member = p.member as unknown as { full_name: string; rent_mode: string } | null;
  const recorder = p.recorder as unknown as { full_name: string } | null;
  const valid = p.status === "paid" && !p.voided_at;
  const no = p.id.slice(0, 8).toUpperCase();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={isTop(viewer) ? "/dashboard/rent" : "/dashboard/me"} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-navy"><ArrowLeft className="size-4" /> ফিরে যান</Link>
        <PrintActions target="rent-receipt" fileName={`rosid-${no}`} />
      </div>

      <article id="rent-receipt" className="mx-auto max-w-xl overflow-hidden rounded-[1.75rem] border border-line bg-white shadow-[var(--shadow-soft)] print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        <div className="tex tex-blue flex items-center justify-between gap-4 px-7 py-6">
          <div className="flex items-center gap-3">
            <LogoMark src={publicUrl("gallery", site.logo, 256)} className="size-12 rounded-2xl ring-2 ring-white/40" />
            <div>
              <p className="display text-xl font-bold">{site.name}</p>
              <p className="text-xs text-white/80">{site.address}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-white/80">রসিদ নং</p>
            <p className="font-mono text-lg font-bold tracking-wider">{no}</p>
          </div>
        </div>

        <div className="space-y-6 px-7 py-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">রুম ভাড়ার রসিদ</p>
              <p className="display mt-1 text-2xl font-bold text-ink">{member?.full_name}</p>
              <p className="text-sm text-muted">{member ? MODE_BN[member.rent_mode] ?? "" : ""} ভাড়া দেন</p>
            </div>
            {valid ? (
              <span className="inline-flex -rotate-6 items-center gap-1.5 rounded-xl border-2 border-emerald-600 px-3 py-1.5 text-sm font-bold text-emerald-600"><BadgeCheck className="size-4" /> পরিশোধিত</span>
            ) : (
              <span className="inline-flex -rotate-6 rounded-xl border-2 border-danger px-3 py-1.5 text-sm font-bold text-danger">{p.voided_at ? "বাতিল" : "বাকি"}</span>
            )}
          </div>

          <dl className="divide-y divide-line rounded-2xl border border-line text-sm">
            <Row label="কোন মাসের ভাড়া" value={`${monthBn(p.month)} ${p.year}`} />
            <Row label={valid ? "জমার তারিখ" : "তারিখ"} value={`${dateBn(p.paid_on, true)} ${p.paid_on.slice(0, 4)}`} />
            <Row label="পরিশোধের ধরন" value={p.status === "paid" ? "নগদ" : "বাকি"} />
            {p.note && <Row label="নোট" value={p.note} />}
            <Row label="টাকা নিয়েছেন" value={recorder?.full_name ?? "—"} />
          </dl>

          <div className="flex items-center justify-between rounded-2xl bg-brand-50 px-5 py-4">
            <span className="font-semibold text-ink-soft">মোট</span>
            <span className="display text-3xl font-bold text-ink">{taka(Number(p.amount))}</span>
          </div>

          <p className="text-center text-xs text-muted">
            কম্পিউটারে তৈরি রসিদ — সই লাগবে না। লেখা হয়েছে {new Date(p.created_at).toLocaleString("bn-BD-u-nu-latn", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" })}।
          </p>
        </div>
      </article>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 px-4 py-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-semibold text-ink">{value}</dd>
    </div>
  );
}

export default function ReceiptPage(props: Parameters<typeof ReceiptContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <ReceiptContent {...props} />
    </Suspense>
  );
}
