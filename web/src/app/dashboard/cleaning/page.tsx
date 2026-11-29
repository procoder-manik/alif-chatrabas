import { Suspense } from "react";
import type { Metadata } from "next";
import { CalendarPlus, CheckCircle2, Sparkles, TriangleAlert } from "lucide-react";
import { ActionForm, Submit } from "@/components/forms";
import { Loading } from "@/components/loading";
import { Badge, Card, Empty, Field, MonthNav, PageHeader, Stat, StatGrid } from "@/components/ui";
import { getViewer, isManager, resolveMonth } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { dateBn, monthBn, todayBD } from "@/lib/format";
import { generateCleaning } from "./actions";
import { CleaningDecision, DutyActions } from "./duty-buttons";
import { MemberToiletView } from "../my-duty-views";
import { PrintActions } from "@/components/print-actions";
import { PrintSheet } from "@/components/print-sheet";

export const metadata: Metadata = { title: "টয়লেট পরিষ্কার" };

type Duty = { id: string; date: string; toilet: string; memberId: string; name: string; status: string; approved: boolean; doneOn: string | null };

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function CleaningContent({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ m }, viewer] = await Promise.all([searchParams, getViewer()]);
  const { year, month } = await resolveMonth(m);
  const today = todayBD();
  const from = `${year}-${String(month).padStart(2, "0")}-01`;
  const monthEnd = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  const to = monthEnd > addDays(today, 42) ? monthEnd : addDays(today, 42);

  const supabase = await createClient();
  let duties: Duty[] = [];
  let members: { id: string; name: string }[] = [];
  let toilets: string[] = ["T-1", "T-2", "T-3"];
  if (supabase) {
    const [d, mem, t] = await Promise.all([
      supabase
        .from("cleaning_duties")
        .select("id, duty_date, status, member_id, approved_at, done_on, toilets!cleaning_duties_toilet_id_fkey(code), members!cleaning_duties_member_id_fkey(full_name)")
        .gte("duty_date", from)
        .lte("duty_date", to)
        .not("status", "in", "(reassigned,cancelled)")
        .order("duty_date"),
      supabase.from("members").select("id, full_name").eq("member_type", "boarder").eq("status", "active").order("display_order"),
      supabase.from("toilets").select("code").eq("is_active", true).order("code"),
    ]);
    duties = (d.data ?? []).map((x) => ({
      id: x.id, date: x.duty_date, status: x.status, memberId: x.member_id, approved: x.approved_at != null, doneOn: x.done_on,
      toilet: (x.toilets as unknown as { code: string }).code,
      name: (x.members as unknown as { full_name: string }).full_name,
    }));
    members = (mem.data ?? []).map((x) => ({ id: x.id, name: x.full_name }));
    toilets = (t.data ?? []).map((x) => x.code);
  }

  const manager = isManager(viewer);
  const weeks = [...new Set(duties.map((d) => d.date))];
  const inMonth = duties.filter((d) => d.date >= from && d.date <= monthEnd);
  const overdue = inMonth.filter((d) => d.status === "assigned" && d.date < today);
  const perPerson = members.map((p) => {
    const mine = inMonth.filter((d) => d.memberId === p.id);
    return { ...p, total: mine.length, done: mine.filter((d) => d.status === "done").length, missed: mine.filter((d) => d.status === "missed").length };
  });
  const nextDate = weeks.find((w) => w >= today);
  const lastDate = weeks[weeks.length - 1];

  // My own turns (with earlier months' ones still not done) and my waiting requests
  const { data: reqs } = supabase && !viewer.demo
    ? await supabase.from("duty_makeup_requests").select("duty_id, status, decision_note").eq("member_id", viewer.memberId).order("created_at", { ascending: false })
    : { data: [] as { duty_id: string; status: string; decision_note: string | null }[] };
  const { data: myFines } = supabase && !viewer.demo
    ? await supabase.from("fines").select("amount, ref_date, fine_date").eq("member_id", viewer.memberId).eq("rule_code", "missed_cleaning").is("voided_at", null)
    : { data: [] as { amount: number; ref_date: string | null; fine_date: string }[] };
  const fineByMonth: Record<string, number> = {};
  for (const f of myFines ?? []) {
    const k = (f.ref_date ?? f.fine_date).slice(0, 7);
    fineByMonth[k] = (fineByMonth[k] ?? 0) + Number(f.amount);
  }
  const latestReq = new Map<string, { status: string; decision_note: string | null }>();
  for (const r of reqs ?? []) if (!latestReq.has(r.duty_id)) latestReq.set(r.duty_id, r);
  const rejected = Object.fromEntries([...latestReq].filter(([, r]) => r.status === "rejected").map(([k, r]) => [k, r.decision_note]));
  const { data: older } = supabase && !viewer.demo
    ? await supabase.from("cleaning_duties").select("id, duty_date, status, approved_at, toilets!cleaning_duties_toilet_id_fkey(code)")
        .eq("member_id", viewer.memberId).lt("duty_date", from).gte("duty_date", addDays(from, -92)).in("status", ["assigned", "missed"])
    : { data: [] };
  const myTurns = [
    ...duties.filter((d) => d.memberId === viewer.memberId),
    ...(older ?? []).map((o) => ({ id: o.id, date: o.duty_date, status: o.status as string, memberId: viewer.memberId, approved: o.approved_at != null, doneOn: null, toilet: (o.toilets as unknown as { code: string }).code, name: viewer.name })),
  ]
    .sort((x, y) => y.date.localeCompare(x.date))
    .map((d) => ({ id: d.id, date: d.date, toilet: d.toilet, status: d.status, approved: d.approved }));
  const { data: swapRows } = supabase && !viewer.demo ? await supabase.rpc("swappable_turns", { p_kind: "cleaning" }) : { data: [] };
  const swapList = (swapRows ?? []).map((x: { duty_id: string; member_id: string; on_date: string }) => ({ dutyId: x.duty_id, memberId: x.member_id, date: x.on_date }));
  const mine = (
    <MemberToiletView
      turns={myTurns}
      today={today}
      members={members.filter((x) => x.id !== viewer.memberId)}
      suggest={weeks.filter((w) => w >= today).slice(0, 4)}
      pending={[...latestReq].filter(([, r]) => r.status === "pending").map(([k]) => k)}
      fineByMonth={fineByMonth}
      rejected={rejected}
      swaps={swapList}
    />
  );

  // Ordinary members: only their own turns
  if (!manager) {
    return (
      <div className="space-y-6">
        <PageHeader title="টয়লেট পরিষ্কার" subtitle={`${monthBn(month)} ${year} — আমার পালা`}>
          <MonthNav year={year} month={month} basePath="/dashboard/cleaning" />
        </PageHeader>
        {mine}
      </div>
    );
  }
  // Managers too can miss a turn: their own unfinished ones on top, with the same request button
  const myOpen = myTurns.some((d) => d.status === "missed" || (d.status === "assigned" && d.date < today));

  return (
    <div className="space-y-6">
      <PageHeader title="টয়লেট পরিষ্কার" subtitle={`${monthBn(month)} ${year} — প্রতি সপ্তাহে তিনজন, তিনটি টয়লেট`}>
        <MonthNav year={year} month={month} basePath="/dashboard/cleaning" />
      </PageHeader>

      {myOpen && mine}

      <StatGrid>
        <Stat label="এ মাসের পালা" value={`${inMonth.length} টি`} icon={Sparkles} tone="strong" />
        <Stat label="সম্পন্ন" value={`${inMonth.filter((d) => d.status === "done").length} টি`} icon={CheckCircle2} tone="credit" />
        <Stat label="সম্পন্ন চিহ্নিত হয়নি" value={`${overdue.length} টি`} icon={TriangleAlert} tone={overdue.length ? "warn" : "plain"} hint="তারিখ পার হয়েছে" />
        <Stat label="মিস" value={`${inMonth.filter((d) => d.status === "missed").length} টি`} icon={TriangleAlert} tone="due" hint="জরিমানা পাতায় প্রস্তাব যাবে" />
      </StatGrid>

      <PrintActions target="cleaning" fileName={`toilet-pala-${year}-${String(month).padStart(2, "0")}`} />
      <PrintSheet id="cleaning" title="টয়লেট পরিষ্কারের পালা" subtitle={`${monthBn(month)} ${year}`}>
      <Card title="পালার তালিকা" description="নিজের পালা শেষ হলে ‘সম্পন্ন’ চাপুন; না পারলে ম্যানেজার বদলি দেবেন" flush>
        {weeks.length ? (
          <div className="scroll-x">
            <table className="stack data-table min-w-[48rem]">
              <thead>
                <tr><th>তারিখ</th>{toilets.map((t) => <th key={t}>টয়লেট {t.slice(2)}</th>)}</tr>
              </thead>
              <tbody>
                {weeks.map((w) => (
                  <tr key={w} className={w === nextDate ? "bg-emerald/5" : w < today ? "opacity-80" : undefined}>
                    <th scope="row" className="whitespace-nowrap text-left font-semibold text-navy">
                      {dateBn(w, true)}
                      {w === nextDate && <Badge tone="ok">পরের পালা</Badge>}
                    </th>
                    {toilets.map((t) => {
                      const d = duties.find((x) => x.date === w && x.toilet === t);
                      if (!d) return <td key={t} data-label={`টয়লেট ${t.slice(2)}`} className="text-muted">—</td>;
                      const late = d.status === "assigned" && d.date < today;
                      const mine = d.memberId === viewer.memberId;
                      return (
                        <td key={t} data-label={`টয়লেট ${t.slice(2)}`}>
                          <div className="flex flex-col items-end gap-1.5 md:items-start">
                            <span className={`font-semibold ${mine ? "text-emerald-600" : "text-navy"}`}>
                              {d.name} {mine && <span className="text-xs font-normal">(আপনি)</span>}
                            </span>
                            {d.status === "done" && !d.approved ? (
                              <>
                                <Badge tone="warn">অনুমোদনের অপেক্ষায়{d.doneOn && d.doneOn !== d.date ? ` · ${dateBn(d.doneOn)}` : ""}</Badge>
                                {manager && <CleaningDecision id={d.id} />}
                              </>
                            ) : d.status === "done" ? <Badge tone="ok">সম্পন্ন</Badge> : d.status === "missed" ? <Badge tone="due">মিস</Badge> : late ? <Badge tone="warn">চিহ্নিত হয়নি</Badge> : null}
                            {(d.status === "assigned" || d.status === "missed") && (mine || manager) && (
                              <DutyActions
                                id={d.id} name={d.name} date={dateBn(d.date)} toilet={`টয়লেট ${t.slice(2)}`}
                                canDone={(mine || manager) && d.date <= today}
                                canManage={manager && d.status === "assigned"}
                                members={members}
                              />
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty icon={Sparkles} title="এই সময়ে কোনো পালা নেই">নিচ থেকে সামনের সপ্তাহগুলোর পালা তৈরি করুন।</Empty></div>
        )}
      </Card>
      </PrintSheet>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="কে কয়বার" description="এ মাসে প্রত্যেকের পালা (সম্পন্ন / মোট)">
          <ul className="flex flex-wrap gap-2">
            {perPerson.map((p) => (
              <li key={p.id} className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm ${p.missed ? "border-danger/30 bg-danger/5 text-danger" : p.total ? "border-emerald/30 bg-emerald/10 text-emerald-700" : "border-line bg-canvas text-muted"}`}>
                <span className="font-semibold">{p.name}</span>
                <span className="rounded-md bg-white/70 px-1.5 text-xs font-bold tabular-nums text-navy">{p.done}/{p.total}</span>
              </li>
            ))}
          </ul>
        </Card>

        {manager && (
          <Card title="সামনের পালা তৈরি করুন" description="যিনি সবচেয়ে আগে পরিষ্কার করেছেন তিনি আগে; যেসব দিনে আগেই পালা আছে সেগুলো বাদ যাবে">
            <ActionForm action={generateCleaning} className="grid gap-4 sm:grid-cols-3">
              <Field label="প্রথম দিন">
                <input type="date" name="from" required defaultValue={lastDate ? addDays(lastDate, 7) : today} className="field" />
              </Field>
              <Field label="কয় সপ্তাহ">
                <select name="weeks" defaultValue="6" className="field">
                  {[1, 2, 3, 4, 6, 8, 12].map((n) => <option key={n} value={n}>{n} সপ্তাহ</option>)}
                </select>
              </Field>
              <div className="flex items-end"><Submit><CalendarPlus className="size-4" /> তৈরি করুন</Submit></div>
            </ActionForm>
          </Card>
        )}
      </div>
    </div>
  );
}

export default function CleaningPage(props: Parameters<typeof CleaningContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <CleaningContent {...props} />
    </Suspense>
  );
}
