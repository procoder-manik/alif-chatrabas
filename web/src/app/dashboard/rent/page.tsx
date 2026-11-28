import { Suspense } from "react";
import type { Metadata } from "next";
import { AlarmClock, CalendarCheck2, CheckCircle2, Clock3, KeyRound, ReceiptText, Wallet } from "lucide-react";
import { ActionForm, Submit, VoidButton } from "@/components/forms";
import { Loading } from "@/components/loading";
import { Avatar, Badge, Card, Empty, Field, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { getViewer, isTop } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { dateBn, monthBn, taka, todayBD } from "@/lib/format";
import { publicUrl } from "@/lib/media";
import { saveRentSettings, voidRent } from "./actions";
import { MarkPaid, RentActions, type RentRowData } from "./rent-buttons";
import Link from "next/link";

export const metadata: Metadata = { title: "রুম ভাড়া" };

const MODE_BN = { advance: "অগ্রিম", month_end: "মাস শেষে" } as const;
const ym = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}`;

async function RentContent() {
  const viewer = await getViewer();
  if (!isTop(viewer)) return <div className="space-y-6"><PageHeader title="রুম ভাড়া" /><Notice>রুম ভাড়ার হিসাব রাখেন অ্যাডমিন ও মেস মনিটর। নিজের ভাড়ার অবস্থা ‘আমার হিসাব’ পাতায় দেখুন।</Notice></div>;
  const supabase = await createClient();
  if (!supabase || viewer.demo) return <div className="space-y-6"><PageHeader title="রুম ভাড়া" /><Notice>ডেমো মোড — ডাটাবেস যুক্ত হলে দেখাবে।</Notice></div>;
  const today = todayBD();

  const [{ data: status }, { data: members }, { data: settings }, { data: payments }] = await Promise.all([
    supabase.rpc("rent_status"),
    supabase.from("members").select("id, full_name, photo_path, rent_amount, rent_mode").eq("member_type", "boarder").eq("status", "active").order("display_order"),
    supabase.from("mess_settings").select("rent_due_day, fine_late_rent, rent_fine_auto, rent_tracking_from").eq("id", 1).single(),
    supabase.from("rent_payments").select("id, year, month, amount, paid_on, note, status, voided_at, void_reason, members!rent_payments_member_id_fkey(full_name)").order("created_at", { ascending: false }).limit(30),
  ]);
  const byId = new Map((status ?? []).map((s) => [s.member_id, s]));
  const rows = (members ?? []).map((m) => {
    const s = byId.get(m.id);
    return {
      memberId: m.id, name: m.full_name, photo: m.photo_path, amount: m.rent_amount == null ? null : Number(m.rent_amount),
      mode: (m.rent_mode as RentRowData["mode"]) ?? "month_end",
      dueMonth: s ? ym(s.due_year, s.due_month) : today.slice(0, 7),
      dueLabel: s ? `${monthBn(s.due_month)} ${s.due_year}` : "—",
      isPaid: s?.is_paid ?? false, late: s?.late ?? false, fined: s?.fined ?? false, paid: Number(s?.paid ?? 0),
      arrearsMonths: s?.arrears_months ?? 0, arrears: Number(s?.arrears_amount ?? 0),
    };
  });
  const tracked = rows.filter((r) => r.amount);
  const unpaid = tracked.filter((r) => !r.isPaid);
  const arrearsTotal = tracked.reduce((t, r) => t + r.arrears, 0);
  const advance = tracked.filter((r) => r.mode === "advance").length;
  const dueDay = settings?.rent_due_day ?? 10;
  const autoFine = settings?.rent_fine_auto ?? false;

  return (
    <div className="space-y-6">
      <PageHeader title="রুম ভাড়া" subtitle={`প্রতি মাসের ${dueDay} তারিখের মধ্যে — অগ্রিম যাঁরা দেন চলতি মাসের, মাস শেষে যাঁরা দেন আগের মাসের ভাড়া`} />

      <StatGrid>
        <Stat label="এবারের ভাড়া দিয়েছেন" value={`${tracked.length - unpaid.length} / ${tracked.length}`} icon={CheckCircle2} tone="green" />
        <Stat label="এখনো বাকি" value={`${unpaid.length} জন`} icon={Clock3} tone={unpaid.length ? "due" : "plain"} hint={unpaid.filter((r) => r.late).length ? `${unpaid.filter((r) => r.late).length} জনের দেরি হয়েছে` : undefined} />
        <Stat label="আগের মাসগুলোর বকেয়া" value={taka(arrearsTotal)} icon={Wallet} tone={arrearsTotal > 0 ? "indigo" : "plain"} hint={`${tracked.filter((r) => r.arrearsMonths).length} জনের`} />
        <Stat label="অগ্রিম / মাস শেষে" value={`${advance} / ${tracked.length - advance}`} icon={CalendarCheck2} />
      </StatGrid>

      {tracked.length === 0 && (
        <Notice>এখনো কারও মাসিক ভাড়া লেখা হয়নি। নিচের তালিকায় প্রত্যেকের পাশে ‘ভাড়া’ চেপে টাকার পরিমাণ ও অগ্রিম/মাস শেষে বেছে দিন।</Notice>
      )}

      <Card title="সবার ভাড়া" description="সবুজ = এবারের ভাড়া পরিশোধিত, লাল = বাকি" flush>
        <div className="scroll-x">
          <table className="stack data-table min-w-[52rem]">
            <thead>
              <tr><th>সদস্য</th><th className="text-right">মাসিক ভাড়া</th><th>পদ্ধতি</th><th>এবারের কিস্তি</th><th>অবস্থা</th><th className="text-right">আগের বকেয়া</th><th className="text-right">কাজ</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.memberId}>
                  <th scope="row" className="text-left">
                    <span className="flex items-center gap-3">
                      <Avatar name={r.name} src={publicUrl("avatars", r.photo, 320)} size="sm" />
                      <span className="font-semibold text-navy">{r.name}</span>
                    </span>
                  </th>
                  <td data-label="মাসিক ভাড়া" className="text-right tabular-nums">{r.amount ? taka(r.amount) : <span className="text-muted">ঠিক হয়নি</span>}</td>
                  <td data-label="পদ্ধতি">{r.amount ? <Badge tone={r.mode === "advance" ? "ink" : "muted"}>{MODE_BN[r.mode]}</Badge> : "—"}</td>
                  <td data-label="এবারের কিস্তি" className="text-sm">{r.amount ? r.dueLabel : "—"}</td>
                  <td data-label="অবস্থা">
                    {!r.amount ? <span className="text-muted">—</span> : r.isPaid ? (
                      <Badge tone="ok"><CheckCircle2 className="mr-1 inline size-3" />পরিশোধিত</Badge>
                    ) : (
                      <span className="flex flex-wrap gap-1">
                        <Badge tone={r.late ? "due" : "warn"}>{r.late ? "দেরি হয়েছে" : "বাকি"}{r.paid > 0 && ` (৳${r.paid} পেয়েছি)`}</Badge>
                        {r.fined && <Badge tone="muted">জরিমানা হয়েছে</Badge>}
                      </span>
                    )}
                  </td>
                  <td data-label="আগের বকেয়া" className="text-right tabular-nums">
                    {r.arrearsMonths ? <span className="font-semibold text-danger">{taka(r.arrears)} <span className="text-xs font-normal">({r.arrearsMonths} মাস)</span></span> : <span className="text-muted">—</span>}
                  </td>
                  <td><RentActions row={r} today={today} autoFine={autoFine} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card title="সাম্প্রতিক জমা ও বাকি" description="নগদ জমার রসিদ প্রিন্ট বা PDF করা যায়" flush>
          {payments?.length ? (
            <ul className="divide-y divide-line">
              {payments.map((p) => {
                const name = (p.members as unknown as { full_name: string } | null)?.full_name ?? "";
                const due = p.status === "due";
                return (
                  <li key={p.id} className={`flex flex-wrap items-center gap-3 px-5 py-3 text-sm ${p.voided_at ? "text-muted line-through" : ""}`}>
                    <span className={`flex size-9 items-center justify-center rounded-full ${due ? "bg-amber/15 text-amber-700" : "bg-emerald/10 text-emerald-600"}`}><KeyRound className="size-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 font-semibold text-navy">{name} <Badge tone={due ? "warn" : "ok"}>{due ? "বাকি" : "নগদ"}</Badge></span>
                      <span className="block text-xs text-muted">{monthBn(p.month)} {p.year}-এর ভাড়া · {dateBn(p.paid_on)}{p.note && ` · ${p.note}`}{p.voided_at && ` · বাতিল: ${p.void_reason}`}</span>
                    </span>
                    <span className="font-bold tabular-nums text-ink">{taka(Number(p.amount))}</span>
                    {!p.voided_at && (due ? (
                      <MarkPaid id={p.id} today={today} label={`${name} — ${monthBn(p.month)} ${p.year}`} />
                    ) : (
                      <Link href={`/dashboard/rent/receipt/${p.id}`} className="btn-outline h-8 px-3 text-xs"><ReceiptText className="size-3.5" /> রসিদ</Link>
                    ))}
                    {!p.voided_at && <VoidButton action={voidRent} id={p.id} />}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="p-5"><Empty icon={KeyRound} title="এখনো কোনো ভাড়া জমা নেওয়া হয়নি" /></div>
          )}
        </Card>

        <Card title="ভাড়ার নিয়ম" description="দেরিতে জরিমানা নিজে থেকে বসবে, নাকি আপনি হাতে বসাবেন">
          <ActionForm action={saveRentSettings} keep className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="শেষ তারিখ (প্রতি মাসে)">
                <input type="number" name="due_day" min={1} max={28} defaultValue={dueDay} className="field" />
              </Field>
              <Field label="দেরির জরিমানা (টাকা)">
                <input type="number" name="fine" min={0} defaultValue={Number(settings?.fine_late_rent ?? 50)} className="field" />
              </Field>
            </div>
            <Field label="কোন মাস থেকে হিসাব রাখা হচ্ছে" hint="এর আগের মাসগুলো বকেয়া হিসেবে ধরা হবে না">
              <input type="month" name="from" defaultValue={(settings?.rent_tracking_from ?? today).slice(0, 7)} className="field" />
            </Field>
            <label className="flex items-start gap-3 rounded-xl border border-line bg-canvas p-3 text-sm">
              <input type="checkbox" name="auto" defaultChecked={autoFine} className="mt-0.5 size-4 accent-navy" />
              <span>
                <span className="font-semibold text-navy">দেরি হলে জরিমানা নিজে থেকে বসবে</span>
                <span className="block text-muted">সাধারণত বন্ধ থাকে: তখন দেরি হলে তালিকায় ‘জরিমানা’ বোতাম আসে, আপনি দেখে বসাবেন।</span>
              </span>
            </label>
            <p className="flex items-center gap-2 text-xs text-muted"><AlarmClock className="size-4" /> শেষ তারিখের ৩ দিন আগে থেকে বাকি থাকা সদস্যরা অ্যাকাউন্টে ও ইমেইলে মনে করিয়ে দেওয়ার বার্তা পান।</p>
            <Submit>সংরক্ষণ করুন</Submit>
          </ActionForm>
        </Card>
      </div>
    </div>
  );
}

export default function RentPage() {
  return (
    <Suspense fallback={<Loading />}>
      <RentContent />
    </Suspense>
  );
}
