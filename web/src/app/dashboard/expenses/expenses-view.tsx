import { AlertTriangle, CheckCircle2, Receipt, Users } from "lucide-react";
import { ActionForm, Submit, VoidButton } from "@/components/forms";
import { Badge, Card, Empty, Field, MonthNav, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { getPeriodSheet } from "@/lib/data/dashboard";
import { canWrite, getViewer, resolveMonth } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { dateBn, monthBn, taka, todayBD } from "@/lib/format";
import { addExpense, voidExpense } from "./actions";
import { PaidButton } from "./paid-button";
import { BillUpload } from "./bill-upload";
import { EditExpenseButton } from "./edit-expense";
import { publicUrl } from "@/lib/media";
import { PrintActions } from "@/components/print-actions";
import { PrintSheet } from "@/components/print-sheet";

/** Utility bills live on the "বিদ্যুৎ ও বিল" page; everything else on "অন্যান্য খরচ". */
export const UTILITY_CODES = ["electricity", "gas", "water", "wifi"];

type Row = {
  id: string; date: string; due: string | null; amount: number; status: "paid" | "unpaid"; paidOn: string | null;
  description: string | null; category: string; voided: boolean; voidReason: string | null; image: string | null; categoryId: number;
};

export async function ExpensesView({
  m, basePath, title, subtitle, utilities,
}: {
  m?: string; basePath: string; title: string; subtitle: string; utilities: boolean;
}) {
  const viewer = await getViewer();
  const { period, year, month } = await resolveMonth(m);
  const header = (
    <PageHeader title={title} subtitle={`${monthBn(month)} ${year} — ${subtitle}`}>
      <MonthNav year={year} month={month} basePath={basePath} />
    </PageHeader>
  );
  if (!period) return <div className="space-y-6">{header}<Notice>এই মাস এখনো খোলা হয়নি।</Notice></div>;

  const supabase = await createClient();
  let categories: { id: number; code: string; name: string }[] = [];
  let rows: Row[] = [];
  if (supabase) {
    const [cats, exp] = await Promise.all([
      supabase.from("expense_categories").select("id, code, name_bn").eq("is_active", true).order("sort_order"),
      supabase
        .from("shared_expenses")
        .select("id, category_id, expense_date, due_date, amount, status, paid_on, description, voided_at, void_reason, bill_image_path, expense_categories(code, name_bn)")
        .eq("period_id", period.id)
        .order("expense_date", { ascending: false }),
    ]);
    categories = (cats.data ?? [])
      .filter((c) => UTILITY_CODES.includes(c.code) === utilities)
      .map((c) => ({ id: c.id, code: c.code, name: c.name_bn }));
    rows = (exp.data ?? [])
      .filter((e) => UTILITY_CODES.includes((e.expense_categories as unknown as { code: string }).code) === utilities)
      .map((e) => ({
        id: e.id, date: e.expense_date, due: e.due_date, amount: Number(e.amount), status: e.status, paidOn: e.paid_on,
        description: e.description, category: (e.expense_categories as unknown as { name_bn: string }).name_bn,
        voided: e.voided_at != null, voidReason: e.void_reason, image: e.bill_image_path, categoryId: e.category_id,
      }));
  }
  const sheet = await getPeriodSheet(period);

  const live = rows.filter((r) => !r.voided);
  const total = live.reduce((s, r) => s + r.amount, 0);
  const unpaid = live.filter((r) => r.status === "unpaid");
  const today = todayBD();
  const overdue = unpaid.filter((r) => r.due && r.due < today);
  const byCategory = new Map<string, number>();
  for (const r of live) byCategory.set(r.category, (byCategory.get(r.category) ?? 0) + r.amount);
  const writable = canWrite(viewer, period);

  return (
    <div className="space-y-6">
      {header}

      <StatGrid>
        <Stat label="এ পাতার মোট খরচ" value={taka(total)} icon={Receipt} tone="strong" />
        <Stat label="অপরিশোধিত" value={taka(unpaid.reduce((s, r) => s + r.amount, 0))} icon={AlertTriangle} tone={unpaid.length ? "warn" : "plain"} hint={`${unpaid.length} টি বিল`} />
        <Stat label="মেয়াদ পার" value={`${overdue.length} টি`} icon={AlertTriangle} tone={overdue.length ? "due" : "plain"} />
        <Stat label="জনপ্রতি ভাগ (সব অতিরিক্ত খরচ)" value={taka(sheet.extraPerMember)} icon={Users} hint={`${sheet.memberCount} জনের মধ্যে সমান ভাগ`} />
      </StatGrid>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        {writable ? (
          <Card title="নতুন খরচ বা বিল" description="মাসে উপস্থিত সব সদস্যের মধ্যে সমান ভাগ হবে">
            <ActionForm action={addExpense} className="grid gap-4 sm:grid-cols-2">
              <Field label="খাত">
                <select name="category_id" required defaultValue="" className="field">
                  <option value="" disabled>বাছাই করুন</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="টাকা (৳)">
                <input type="number" name="amount" required min={1} step="1" inputMode="numeric" className="field" />
              </Field>
              <Field label="তারিখ">
                <input type="date" name="expense_date" required defaultValue={today >= period.startsOn && today <= period.endsOn ? today : period.startsOn} min={period.startsOn} max={period.endsOn} className="field" />
              </Field>
              <Field label="শেষ তারিখ (বিলের, ঐচ্ছিক)">
                <input type="date" name="due_date" className="field" />
              </Field>
              <Field label="বিবরণ (ঐচ্ছিক)">
                <input name="description" placeholder={utilities ? "যেমন: অক্টোবরের রিডিং" : "যেমন: হারপিক, ভিম"} className="field" />
              </Field>
              <Field label="অবস্থা">
                <select name="status" defaultValue="unpaid" className="field">
                  <option value="unpaid">অপরিশোধিত</option>
                  <option value="paid">পরিশোধিত</option>
                </select>
              </Field>
              <div className="sm:col-span-2"><Submit>খরচ সংরক্ষণ করুন</Submit></div>
            </ActionForm>
          </Card>
        ) : (
          <Notice>খরচ লেখেন ম্যানেজার; আপনি দেখতে পারবেন।</Notice>
        )}

        <Card title="খাত অনুযায়ী" flush>
          {byCategory.size ? (
            <ul className="divide-y divide-line">
              {[...byCategory.entries()].sort((a, b) => b[1] - a[1]).map(([c, v]) => (
                <li key={c} className="px-5 py-3">
                  <div className="flex justify-between text-sm"><span className="font-medium text-navy">{c}</span><span className="font-semibold tabular-nums">{taka(v)}</span></div>
                  <div className="mt-2 h-1.5 rounded-full bg-canvas"><div className="h-1.5 rounded-full bg-emerald" style={{ width: `${Math.max(4, (v / total) * 100)}%` }} /></div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-5"><Empty icon={Receipt} title="এখনো কোনো খরচ নেই" /></div>
          )}
        </Card>
      </div>

      <PrintActions target="expenses" fileName={`khoroch-${year}-${String(month).padStart(2, "0")}`} />
      <PrintSheet id="expenses" title="অতিরিক্ত খরচ" subtitle={`${monthBn(month)} ${year}`}>
      <Card title="সব খরচ" flush>
        {rows.length ? (
          <div className="scroll-x">
            <table className="stack data-table min-w-[46rem]">
              <thead>
                <tr><th>তারিখ</th><th>খাত</th><th>বিবরণ</th><th className="text-right">টাকা</th><th>অবস্থা</th><th className="text-right">কাজ</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const late = !r.voided && r.status === "unpaid" && r.due && r.due < today;
                  return (
                    <tr key={r.id} className={r.voided ? "text-muted line-through" : undefined}>
                      <td data-label="তারিখ" className="whitespace-nowrap">{dateBn(r.date)}</td>
                      <td data-label="খাত" className="font-semibold text-navy">{r.category}</td>
                      <td data-label="বিবরণ" className="text-slate">{r.description ?? "—"}</td>
                      <td data-label="টাকা" className="text-right font-semibold tabular-nums">{taka(r.amount)}</td>
                      <td data-label="অবস্থা" className="no-underline">
                        {r.voided ? (
                          <span className="text-xs">বাতিল: {r.voidReason}</span>
                        ) : r.status === "paid" ? (
                          <Badge tone="ok"><CheckCircle2 className="size-3" /> পরিশোধিত {r.paidOn && dateBn(r.paidOn)}</Badge>
                        ) : (
                          <Badge tone={late ? "due" : "warn"}>{late ? "মেয়াদ পার" : "অপরিশোধিত"}{r.due && ` — ${dateBn(r.due)}`}</Badge>
                        )}
                      </td>
                      <td>
                        {!r.voided && writable && (
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {utilities && <BillUpload id={r.id} url={publicUrl("bills", r.image)} title={`${r.category} — ${dateBn(r.date)}`} />}
                            <EditExpenseButton
                              row={{ id: r.id, date: r.date, categoryId: r.categoryId, description: r.description, amount: r.amount, due: r.due, status: r.status }}
                              categories={categories}
                              min={period.startsOn}
                              max={period.endsOn}
                            />
                            {r.status === "unpaid" && <PaidButton id={r.id} />}
                            <VoidButton action={voidExpense} id={r.id} />
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty icon={Receipt} title="এই মাসে কোনো খরচ লেখা হয়নি" /></div>
        )}
      </Card>
      </PrintSheet>
    </div>
  );
}
