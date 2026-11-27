import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Loading } from "@/components/loading";
import { Badge, Card, Empty, MonthNav, Notice, PageHeader } from "@/components/ui";
import { getViewer, isManager, resolveMonth } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { monthBn, taka } from "@/lib/format";

export const metadata: Metadata = { title: "ইনভয়েস" };

async function InvoicesContent({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ m }, viewer] = await Promise.all([searchParams, getViewer()]);
  const { period, year, month } = await resolveMonth(m);
  const header = (
    <PageHeader title="ইনভয়েস" subtitle={`${monthBn(month)} ${year} — মাস Close হলে প্রত্যেকের ইনভয়েস তৈরি হয়`}>
      <MonthNav year={year} month={month} basePath="/dashboard/invoices" />
    </PageHeader>
  );
  if (!period) return <div className="space-y-6">{header}<Notice>এই মাস এখনো খোলা হয়নি।</Notice></div>;

  const supabase = await createClient();
  let rows: { id: string; no: string; version: number; current: boolean; at: string; name: string; closing: number; reason: string | null }[] = [];
  if (supabase) {
    let q = supabase
      .from("invoices")
      .select("id, invoice_no, version, generated_at, revision_reason, member_id, members!invoices_member_id_fkey(full_name), member_statements!invoices_statement_id_fkey(is_current, closing_balance)")
      .eq("period_id", period.id)
      .order("version", { ascending: false });
    if (!isManager(viewer)) q = q.eq("member_id", viewer.memberId);
    const { data } = await q;
    rows = (data ?? []).map((r) => {
      const st = r.member_statements as unknown as { is_current: boolean; closing_balance: number };
      return {
        id: r.id, no: r.invoice_no, version: r.version, at: r.generated_at, reason: r.revision_reason,
        name: (r.members as unknown as { full_name: string }).full_name, current: st.is_current, closing: Number(st.closing_balance),
      };
    }).sort((a, b) => a.name.localeCompare(b.name) || b.version - a.version);
  }

  return (
    <div className="space-y-6">
      {header}
      <Card title={isManager(viewer) ? "সবার ইনভয়েস" : "আমার ইনভয়েস"} description="আগের সংস্করণ কখনো মুছে যায় না; সংশোধন হলে নতুন সংস্করণ তৈরি হয়" flush>
        {rows.length ? (
          <div className="scroll-x">
            <table className="data-table min-w-[40rem]">
              <thead><tr><th>সদস্য</th><th>ইনভয়েস নম্বর</th><th>সংস্করণ</th><th className="text-right">ব্যালেন্স</th><th /></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={r.current ? undefined : "text-muted"}>
                    <td className="font-semibold text-navy">{r.name}</td>
                    <td className="font-mono text-xs">{r.no}</td>
                    <td>
                      <Badge tone={r.current ? "ok" : "muted"}>v{r.version} {r.current ? "বর্তমান" : "পুরোনো"}</Badge>
                      {r.reason && <span className="block text-xs text-muted">{r.reason}</span>}
                    </td>
                    <td className={`text-right font-semibold tabular-nums ${r.closing < 0 ? "text-danger" : "text-emerald-600"}`}>{taka(r.closing)}</td>
                    <td className="text-right">
                      <Link href={`/dashboard/invoices/${r.id}`} className="btn-outline h-8 px-3 text-xs"><FileText className="size-3.5" /> দেখুন</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5">
            <Empty icon={FileText} title="এই মাসের ইনভয়েস এখনো তৈরি হয়নি">মাসিক হিসাব পেজ থেকে মাস Close করলে প্রত্যেকের ইনভয়েস তৈরি হবে।</Empty>
          </div>
        )}
      </Card>
    </div>
  );
}

export default function InvoicesPage(props: Parameters<typeof InvoicesContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <InvoicesContent {...props} />
    </Suspense>
  );
}
