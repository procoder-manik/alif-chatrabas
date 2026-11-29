import { Suspense } from "react";
import type { Metadata } from "next";
import { Gavel, ShieldCheck, TriangleAlert } from "lucide-react";
import { ActionForm, Submit, VoidButton } from "@/components/forms";
import { Loading } from "@/components/loading";
import { Badge, Card, Empty, Field, MonthNav, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { canWrite, getViewer, isManager, resolveMonth } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { dateBn, monthBn, taka, todayBD } from "@/lib/format";
import { addManualFine, voidFine } from "./actions";
import { Proposals, type Proposal } from "./proposals";
import { MakeupDecision } from "../me/makeup";
import { PrintActions } from "@/components/print-actions";
import { PrintSheet } from "@/components/print-sheet";

export const metadata: Metadata = { title: "জরিমানা" };

const RULE_BADGE: Record<string, string> = {
  late_deposit_1: "দেরিতে জমা", late_deposit_2: "দেরিতে জমা", deposit_prev_due: "আগের বকেয়া (১০ তারিখ)",
  deposit_new_manager: "১০০০ জমা (১০ তারিখ)", deposit_20th: "জমা কম (২০ তারিখ)", missed_cleaning: "টয়লেট মিস",
  missed_market: "বাজার মিস", missed_meeting: "মিটিং মিস", other: "অন্যান্য",
};

async function FinesContent({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ m }, viewer] = await Promise.all([searchParams, getViewer()]);
  const { period, year, month } = await resolveMonth(m);
  const header = (
    <PageHeader title="জরিমানা" subtitle={`${monthBn(month)} ${year} — মেসের নিয়ম অনুযায়ী`}>
      <MonthNav year={year} month={month} basePath="/dashboard/fines" />
    </PageHeader>
  );
  if (!period) return <div className="space-y-6">{header}<Notice>এই মাস এখনো খোলা হয়নি।</Notice></div>;

  const supabase = await createClient();
  let proposals: Proposal[] = [];
  let members: { id: string; name: string }[] = [];
  let meetingFine = 100;
  let makeups: { id: string; name: string; kind: string; missed: string; wanted: string | null; note: string | null; replacement: string | null }[] = [];
  let fines: { id: string; date: string; name: string; reason: string; amount: number; rule: string | null; voided: boolean; voidReason: string | null }[] = [];
  if (supabase) {
    const [cand, mem, settings, list] = await Promise.all([
      supabase.rpc("rule_fine_candidates", { p_period: period.id }),
      supabase.from("members").select("id, full_name").eq("member_type", "boarder").eq("status", "active").order("display_order"),
      supabase.from("mess_settings").select("fine_missed_meeting").single(),
      supabase
        .from("fines")
        .select("id, fine_date, reason, amount, rule_code, voided_at, void_reason, members!fines_member_id_fkey(full_name)")
        .eq("period_id", period.id)
        .order("fine_date", { ascending: false }),
    ]);
    const { data: mk } = await supabase
      .from("duty_makeup_requests")
      .select("id, kind, missed_on, requested_date, note, members!duty_makeup_requests_member_id_fkey(full_name), sub:members!duty_makeup_requests_replacement_id_fkey(full_name)")
      .eq("status", "pending")
      .order("created_at");
    makeups = (mk ?? []).map((x) => ({
      id: x.id, kind: x.kind, missed: x.missed_on, wanted: x.requested_date, note: x.note,
      replacement: (x.sub as unknown as { full_name: string } | null)?.full_name ?? null,
      name: (x.members as unknown as { full_name: string } | null)?.full_name ?? "",
    }));
    proposals = (cand.data ?? []).map((c) => ({
      periodId: period.id, memberId: c.member_id, name: c.full_name, rule: c.rule_code, refDate: c.ref_date,
      amount: Number(c.amount), reason: c.reason_bn,
    }));
    members = (mem.data ?? []).map((x) => ({ id: x.id, name: x.full_name }));
    meetingFine = Number(settings.data?.fine_missed_meeting ?? 100);
    fines = (list.data ?? []).map((f) => ({
      id: f.id, date: f.fine_date, reason: f.reason, amount: Number(f.amount), rule: f.rule_code, voided: f.voided_at != null,
      voidReason: f.void_reason, name: (f.members as unknown as { full_name: string } | null)?.full_name ?? "",
    }));
  }

  const live = fines.filter((f) => !f.voided);
  const writable = canWrite(viewer, period) && isManager(viewer);
  const today = todayBD();

  return (
    <div className="space-y-6">
      {header}

      {makeups.length > 0 && (
        <Card title={`দায়িত্বের তারিখ বদলের আবেদন (${makeups.length})`} description="মিস হওয়া বা সামনের দায়িত্ব অন্য তারিখে করার আবেদন — অনুমোদন দিলে দায়িত্ব সেই তারিখে যায় এবং এর জরিমানা হয় না (দেওয়া থাকলে উঠে যায়)" flush>
          <ul className="divide-y divide-line">
            {makeups.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-navy">{x.name} — {x.kind === "cleaning" ? "টয়লেট পরিষ্কার" : "বাজার"}</p>
                  <p className="text-sm text-slate">{x.missed < today ? "মিস" : "নির্ধারিত"}: {dateBn(x.missed)}{x.replacement && <> — বদলি: <b>{x.replacement}</b></>}{x.wanted && <> — নিজে করবেন: <b>{dateBn(x.wanted, true)}</b></>}</p>
                  {x.note && <p className="text-sm text-muted">“{x.note}”</p>}
                </div>
                {isManager(viewer) ? <MakeupDecision id={x.id} /> : <Badge tone="warn">অপেক্ষায়</Badge>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <StatGrid cols={3}>
        <Stat label="এ মাসে মোট জরিমানা" value={taka(live.reduce((s, f) => s + f.amount, 0))} icon={Gavel} tone="strong" hint={`${live.length} টি`} />
        <Stat label="প্রস্তাবিত (এখনো দেওয়া হয়নি)" value={`${proposals.length} টি`} icon={TriangleAlert} tone={proposals.length ? "warn" : "plain"} />
        <Stat label="জরিমানা পেয়েছেন" value={`${new Set(live.map((f) => f.name)).size} জন`} icon={ShieldCheck} />
      </StatGrid>

      <Card title="নিয়ম অনুযায়ী প্রস্তাবিত জরিমানা" description="বাজার মিস (৳১০০), টয়লেট মিস (৳৫০) ও পুরনো জমার হিসাব — ম্যানেজার নিশ্চিত করলে তবেই বসবে। ১০ ও ২০ তারিখের জমার জরিমানা নিজে থেকেই বসে।" flush>
        {proposals.length ? (
          <Proposals items={proposals} canAct={writable} />
        ) : (
          <div className="p-5"><Empty icon={ShieldCheck} title="কোনো প্রস্তাবিত জরিমানা নেই">সবাই নিয়ম মেনেছেন, অথবা প্রস্তাবগুলো আগেই দেওয়া হয়েছে।</Empty></div>
        )}
      </Card>

      {writable && (
        <Card title="হাতে জরিমানা দিন" description={`যেমন মিটিংয়ে অনুপস্থিত (নিয়ম ৮: ৳${meetingFine})`}>
          <ActionForm action={addManualFine} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="সদস্য">
              <select name="member_id" required defaultValue="" className="field">
                <option value="" disabled>বাছাই করুন</option>
                {members.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </Field>
            <Field label="ধরন">
              <select name="rule_code" defaultValue="missed_meeting" className="field">
                <option value="missed_meeting">মিটিং মিস</option>
                <option value="other">অন্যান্য</option>
              </select>
            </Field>
            <Field label="তারিখ">
              <input type="date" name="fine_date" required defaultValue={today >= period.startsOn && today <= period.endsOn ? today : period.endsOn} min={period.startsOn} max={period.endsOn} className="field" />
            </Field>
            <Field label="টাকা (৳)">
              <input type="number" name="amount" required min={1} defaultValue={meetingFine} className="field" />
            </Field>
            <Field label="কারণ">
              <input name="reason" required minLength={3} placeholder="যেমন: মাসিক মিটিংয়ে অনুপস্থিত" className="field" />
            </Field>
            <div className="lg:col-span-5"><Submit>জরিমানা দিন</Submit></div>
          </ActionForm>
        </Card>
      )}

      <PrintActions target="fines" fileName={`jorimana-${year}-${String(month).padStart(2, "0")}`} />
      <PrintSheet id="fines" title="জরিমানার তালিকা" subtitle={`${monthBn(month)} ${year}`}>
      <Card title="এই মাসের জরিমানা" description="কেউ ১–২ দিন আগে-পরে টাকা দিয়ে থাকলে ‘মওকুফ’ চাপুন — একই জরিমানা আর বসবে না" flush>
        {fines.length ? (
          <div className="scroll-x">
            <table className="stack data-table min-w-[42rem]">
              <thead><tr><th>তারিখ</th><th>সদস্য</th><th>ধরন</th><th>কারণ</th><th className="text-right">টাকা</th><th /></tr></thead>
              <tbody>
                {fines.map((f) => (
                  <tr key={f.id} className={f.voided ? "text-muted line-through" : undefined}>
                    <td data-label="তারিখ" className="whitespace-nowrap">{dateBn(f.date)}</td>
                    <td data-label="সদস্য" className="font-semibold text-navy">{f.name}</td>
                    <td data-label="ধরন"><Badge tone="due">{RULE_BADGE[f.rule ?? "other"]}</Badge></td>
                    <td data-label="কারণ" className="text-slate">{f.reason}</td>
                    <td data-label="টাকা" className="text-right font-semibold tabular-nums text-danger">{taka(f.amount)}</td>
                    <td className="text-right no-underline">
                      {f.voided ? <span className="text-xs">মওকুফ / বাতিল: {f.voidReason}</span> : writable && <VoidButton action={voidFine} id={f.id} label="মওকুফ" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty icon={Gavel} title="এই মাসে কোনো জরিমানা নেই" /></div>
        )}
      </Card>
      </PrintSheet>
    </div>
  );
}

export default function FinesPage(props: Parameters<typeof FinesContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <FinesContent {...props} />
    </Suspense>
  );
}
