import Link from "next/link";
import { CheckCircle2, Clock3, KeyRound, ReceiptText } from "lucide-react";
import { Card } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { dateBn, monthBn, taka } from "@/lib/format";

const MODE_BN: Record<string, string> = { advance: "অগ্রিম দেন", month_end: "মাস শেষে দেন" };

/** The member's own room rent: this cycle, older unpaid months and receipts. Hidden when no rent is set. */
export async function MyRent({ memberId }: { memberId: string }) {
  const supabase = await createClient();
  if (!supabase) return null;
  const [{ data }, { data: payments }] = await Promise.all([
    supabase.rpc("rent_status"),
    supabase.from("rent_payments").select("id, year, month, amount, paid_on, status").eq("member_id", memberId).is("voided_at", null).order("paid_on", { ascending: false }).limit(4),
  ]);
  const r = (data ?? []).find((x) => x.member_id === memberId);
  if (!r) return null;
  const left = Math.max(Number(r.rent_amount) - Number(r.paid), 0);
  return (
    <Card title="আমার রুম ভাড়া" description={`মাসিক ${taka(Number(r.rent_amount))} · ${MODE_BN[r.rent_mode] ?? ""}`}>
      <div className="flex flex-wrap items-center gap-4">
        <span className={`tex ${r.is_paid ? "tex-green" : r.late ? "tex-indigo" : "tex-blue"} flex size-14 items-center justify-center rounded-2xl`}>
          {r.is_paid ? <CheckCircle2 className="size-6" /> : r.late ? <Clock3 className="size-6" /> : <KeyRound className="size-6" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-navy">{monthBn(r.due_month)} {r.due_year}-এর ভাড়া</p>
          <p className={`text-sm ${r.is_paid ? "text-emerald-600" : r.late ? "text-danger" : "text-slate"}`}>
            {r.is_paid ? "পরিশোধিত — ধন্যবাদ!" : `${taka(left)} বাকি — ${dateBn(r.due_on)}-এর মধ্যে মেস মনিটরকে দিন${r.late ? " (দেরি হয়ে গেছে)" : ""}`}
          </p>
        </div>
      </div>
      {r.arrears_months > 0 && (
        <p className="mt-4 rounded-xl bg-danger/5 px-4 py-3 text-sm text-danger">
          আগের {r.arrears_months} মাসের ভাড়া বাকি আছে — মোট {taka(Number(r.arrears_amount))}।
        </p>
      )}
      {payments && payments.length > 0 && (
        <ul className="mt-4 divide-y divide-line rounded-xl border border-line text-sm">
          {payments.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="flex-1">{monthBn(p.month)} {p.year} · {dateBn(p.paid_on)} · <b>{taka(Number(p.amount))}</b>{p.status === "due" && <span className="ml-1 text-amber-700">(বাকি)</span>}</span>
              {p.status === "paid" && (
                <Link href={`/dashboard/rent/receipt/${p.id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"><ReceiptText className="size-3.5" /> রসিদ</Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
