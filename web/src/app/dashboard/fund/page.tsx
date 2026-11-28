import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowDownLeft, ArrowUpRight, PiggyBank, Plus, Wrench } from "lucide-react";
import { ActionForm, Submit, VoidButton } from "@/components/forms";
import { Loading } from "@/components/loading";
import { Badge, Card, Empty, Field, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { getViewer, isTop } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { dateBn, taka, todayBD } from "@/lib/format";
import { addFundTxn, voidFundTxn } from "./actions";

export const metadata: Metadata = { title: "উন্নয়ন ফান্ড" };

const KIND: Record<string, { label: string; tone: "ok" | "ink" | "due" | "muted" }> = {
  fee: { label: "উন্নয়ন ফি", tone: "ok" },
  contribution: { label: "অনুদান", tone: "ink" },
  expense: { label: "খরচ / কেনাকাটা", tone: "due" },
  adjustment: { label: "সমন্বয়", tone: "muted" },
};

async function FundContent() {
  const viewer = await getViewer();
  const canWrite = !viewer.demo && (isTop(viewer) || viewer.roles.includes("dev_manager"));
  const supabase = await createClient();
  if (!supabase || viewer.demo) return <div className="space-y-6"><PageHeader title="উন্নয়ন ফান্ড" /><Notice>ডেমো মোড — ডাটাবেস যুক্ত হলে দেখাবে।</Notice></div>;

  const [{ data: sum }, { data: txns }, { data: members }] = await Promise.all([
    supabase.rpc("dev_fund_summary").maybeSingle(),
    supabase.from("dev_fund_txns").select("id, txn_date, kind, amount, description, voided_at, void_reason, members!dev_fund_txns_member_id_fkey(full_name)").order("txn_date", { ascending: false }).order("created_at", { ascending: false }).limit(100),
    supabase.from("members").select("id, full_name").eq("member_type", "boarder").order("display_order"),
  ]);
  const balance = Number(sum?.balance ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader title="উন্নয়ন ফান্ড" subtitle="নতুন সদস্যের উন্নয়ন ফি ও অনুদান দিয়ে মেরামত ও কেনাকাটা — সবার জন্য খোলা হিসাব" />
      <StatGrid cols={3}>
        <Stat label="মোট আয়" value={taka(Number(sum?.income ?? 0))} icon={ArrowDownLeft} tone="green" hint="উন্নয়ন ফি + অনুদান" />
        <Stat label="মোট খরচ" value={taka(Number(sum?.spent ?? 0))} icon={ArrowUpRight} tone="indigo" hint="মেরামত ও কেনাকাটা" />
        <Stat label="ফান্ডে আছে" value={taka(balance)} icon={PiggyBank} tone={balance < 0 ? "due" : "strong"} />
      </StatGrid>

      <div className={`grid gap-6 ${canWrite ? "lg:grid-cols-[1.5fr_1fr]" : ""}`}>
        <Card title="লেনদেন" flush>
          {txns?.length ? (
            <ul className="divide-y divide-line">
              {txns.map((t) => {
                const k = KIND[t.kind] ?? KIND.adjustment;
                const out = t.kind === "expense";
                return (
                  <li key={t.id} className={`flex flex-wrap items-center gap-3 px-5 py-3 text-sm ${t.voided_at ? "text-muted line-through" : ""}`}>
                    <span className={`flex size-9 items-center justify-center rounded-full ${out ? "bg-danger/10 text-danger" : "bg-emerald/10 text-emerald-600"}`}>
                      {out ? <Wrench className="size-4" /> : <PiggyBank className="size-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-navy">{t.description}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                        <Badge tone={k.tone}>{k.label}</Badge> {dateBn(t.txn_date)} {t.txn_date.slice(0, 4)}
                        {(t.members as unknown as { full_name: string } | null)?.full_name && <> · {(t.members as unknown as { full_name: string }).full_name}</>}
                        {t.voided_at && <> · বাতিল: {t.void_reason}</>}
                      </span>
                    </span>
                    <span className={`font-bold tabular-nums ${out ? "text-danger" : "text-emerald-600"}`}>{out ? "−" : "+"}{taka(Math.abs(Number(t.amount)))}</span>
                    {canWrite && !t.voided_at && <VoidButton action={voidFundTxn} id={t.id} />}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="p-5"><Empty icon={PiggyBank} title="এখনো কোনো লেনদেন নেই">নতুন সদস্যের উন্নয়ন ফি বা কোনো কেনাকাটা হলে এখানে লেখা হবে।</Empty></div>
          )}
        </Card>

        {canWrite && (
          <Card title="নতুন লেনদেন">
            <ActionForm action={addFundTxn} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="ধরন">
                  <select name="kind" defaultValue="fee" className="field">
                    {Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </Field>
                <Field label="তারিখ">
                  <input name="txn_date" type="date" defaultValue={todayBD()} max={todayBD()} className="field" />
                </Field>
              </div>
              <Field label="বিবরণ">
                <input name="description" required minLength={2} maxLength={300} className="field" placeholder="যেমন: Sabbir-এর উন্নয়ন ফি / ফ্যান মেরামত" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="টাকা">
                  <input name="amount" type="number" step="any" required className="field" />
                </Field>
                <Field label="সদস্য (ঐচ্ছিক)">
                  <select name="member_id" defaultValue="" className="field">
                    <option value="">—</option>
                    {(members ?? []).map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)}
                  </select>
                </Field>
              </div>
              <Submit><Plus className="size-4" /> লিখুন</Submit>
            </ActionForm>
          </Card>
        )}
      </div>
    </div>
  );
}

export default function FundPage() {
  return (
    <Suspense fallback={<Loading />}>
      <FundContent />
    </Suspense>
  );
}
