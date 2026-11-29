import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Loading } from "@/components/loading";
import { Badge, Notice } from "@/components/ui";
import { balanceStatus } from "@/lib/calc/period";
import { getViewer } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { monthBn, qty, taka } from "@/lib/format";
import { PrintActions } from "@/components/print-actions";

export const metadata: Metadata = { title: "ইনভয়েস" };

type Statement = {
  is_current: boolean; opening_balance: number; deposits: number; own_meals: number; billable_meals: number; guest_meals: number;
  meal_rate: number; meal_cost: number; guest_cost: number; extra_share: number; fines: number; room_rent: number;
  other_charges: number; adjustments: number; total_cost: number; closing_balance: number;
  rice_opening: number; rice_deposit: number; rice_used: number; rice_closing: number;
};

async function InvoiceContent({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }] = await Promise.all([params, getViewer()]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  if (!supabase) notFound();

  const { data } = await supabase
    .from("invoices")
    .select("invoice_no, version, generated_at, revision_reason, period_id, member_id, members!invoices_member_id_fkey(full_name), generator:members!invoices_generated_by_fkey(full_name), billing_periods(year, month), member_statements!invoices_statement_id_fkey(*)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound(); // RLS hides invoices the viewer may not read

  const st = data.member_statements as unknown as Statement;
  const p = data.billing_periods as unknown as { year: number; month: number };
  const name = (data.members as unknown as { full_name: string }).full_name;
  const by = (data.generator as unknown as { full_name: string } | null)?.full_name ?? "—";
  const n = (v: number) => Number(v);
  const status = balanceStatus(n(st.closing_balance));

  const charges: [string, number][] = [
    [`মিল খরচ (${qty(n(st.billable_meals))} মিল × ${taka(n(st.meal_rate))})`, n(st.meal_cost)],
    ...(n(st.guest_meals) ? [[`গেস্ট মিল (${qty(n(st.guest_meals))})`, n(st.guest_cost)] as [string, number]] : []),
    ["অতিরিক্ত খরচের ভাগ (বিদ্যুৎ, খালা, ওয়াইফাই, গ্যাস…)", n(st.extra_share)],
    ...(n(st.room_rent) ? [["রুম ভাড়া", n(st.room_rent)] as [string, number]] : []),
    ...(n(st.other_charges) ? [["উন্নয়ন ফি ও অন্যান্য চার্জ", n(st.other_charges)] as [string, number]] : []),
    ...(n(st.fines) ? [["জরিমানা", n(st.fines)] as [string, number]] : []),
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <Link href={`/dashboard/invoices?m=${p.year}-${String(p.month).padStart(2, "0")}`} className="btn-ghost -ml-3"><ArrowLeft className="size-4" /> সব ইনভয়েস</Link>
        <PrintActions target="invoice" fileName={`invoice-${p.year}-${String(p.month).padStart(2, "0")}`} />
      </div>
      {!st.is_current && <Notice>এটি পুরোনো সংস্করণ। পরে মাসটি সংশোধন করে নতুন ইনভয়েস তৈরি হয়েছে।</Notice>}

      <article id="invoice" className="panel mx-auto max-w-3xl p-8 print:max-w-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
          <div>
            <p className="display text-2xl font-extrabold text-navy">আলিফ ছাত্রাবাস</p>
            <p className="text-sm text-muted">মির্জাপুর, দিনাজপুর</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold text-slate">মাসিক ইনভয়েস</p>
            <p className="font-mono text-sm text-navy">{data.invoice_no}</p>
            <Badge tone={st.is_current ? "ok" : "muted"}>সংস্করণ {data.version}</Badge>
          </div>
        </header>

        <dl className="grid grid-cols-2 gap-4 border-b border-line py-6 text-sm sm:grid-cols-4">
          <div><dt className="text-muted">সদস্য</dt><dd className="font-semibold text-navy">{name}</dd></div>
          <div><dt className="text-muted">মাস</dt><dd className="font-semibold text-navy">{monthBn(p.month)} {p.year}</dd></div>
          <div><dt className="text-muted">তৈরি</dt><dd className="font-semibold text-navy">{new Date(data.generated_at).toLocaleDateString("bn-BD-u-nu-latn", { timeZone: "Asia/Dhaka" })}</dd></div>
          <div><dt className="text-muted">তৈরি করেছেন</dt><dd className="font-semibold text-navy">{by}</dd></div>
        </dl>
        {data.revision_reason && <p className="border-b border-line py-3 text-sm text-slate">সংশোধনের কারণ: {data.revision_reason}</p>}

        <table className="mt-6 w-full text-sm">
          <tbody className="divide-y divide-line">
            <tr><td className="py-2.5 text-slate">আগের মাসের ব্যালেন্স</td><td className="py-2.5 text-right font-semibold tabular-nums">{taka(n(st.opening_balance))}</td></tr>
            <tr><td className="py-2.5 text-slate">এই মাসে জমা</td><td className="py-2.5 text-right font-semibold tabular-nums text-emerald-600">+ {taka(n(st.deposits))}</td></tr>
            {n(st.adjustments) !== 0 && <tr><td className="py-2.5 text-slate">সমন্বয়</td><td className="py-2.5 text-right font-semibold tabular-nums">{taka(n(st.adjustments))}</td></tr>}
            {charges.map(([l, v]) => (
              <tr key={l}><td className="py-2.5 text-slate">{l}</td><td className="py-2.5 text-right font-semibold tabular-nums">− {taka(v)}</td></tr>
            ))}
            <tr className="font-semibold"><td className="py-2.5 text-navy">মোট খরচ</td><td className="py-2.5 text-right tabular-nums text-navy">{taka(n(st.total_cost))}</td></tr>
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-navy">
              <th className="py-4 text-left text-base text-navy">সমাপনী ব্যালেন্স</th>
              <td className={`py-4 text-right text-xl font-extrabold tabular-nums ${status.tone === "due" ? "text-danger" : "text-emerald-600"}`}>
                {taka(n(st.closing_balance))} <span className="text-sm font-semibold">({status.bn})</span>
              </td>
            </tr>
          </tfoot>
        </table>

        <div className="mt-4 rounded-xl bg-canvas p-4 text-sm">
          <p className="font-semibold text-navy">চাল (পট)</p>
          <p className="mt-1 text-slate">
            আগের {qty(n(st.rice_opening))} + জমা {qty(n(st.rice_deposit))} − খরচ {qty(n(st.rice_used))} = <span className="font-semibold text-navy">{qty(n(st.rice_closing))}</span>
          </p>
        </div>

        <div className="mt-16 grid grid-cols-2 gap-16 text-center text-sm text-slate">
          <p className="border-t border-text pt-2">সদস্যের স্বাক্ষর</p>
          <p className="border-t border-text pt-2">মিল ম্যানেজারের স্বাক্ষর</p>
        </div>
      </article>
    </div>
  );
}

export default function InvoicePage(props: Parameters<typeof InvoiceContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <InvoiceContent {...props} />
    </Suspense>
  );
}
