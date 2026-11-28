import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getPeriodSheet } from "@/lib/data/dashboard";
import type { PeriodResult } from "@/lib/calc/period";
import type { Period } from "@/lib/data/viewer";

export type ExpenseLine = { id: string; date: string; category: string; code: string; description: string | null; amount: number; status: string; image: string | null };
export type FineLine = { id: string; date: string; name: string; reason: string; amount: number };
export type MarketLine = { id: string; date: string; amount: number | null; status: string; shoppers: string[] };
export type MonthTotal = { year: number; month: number; market: number; extra: number };
export type RentLine = { name: string; mode: string; isPaid: boolean; paidOn: string | null; hasDue: boolean; arrears: number };

export type Accounts = {
  sheet: PeriodResult;
  expenses: ExpenseLine[];
  fines: FineLine[];
  market: MarketLine[];
  deposits: number;
  trend: MonthTotal[];
  rent: RentLine[];
};

/** Everything a member may see about one month (RLS: any linked member can read these). */
export async function getAccounts(period: Period): Promise<Accounts> {
  const sheet = await getPeriodSheet(period);
  const supabase = await createClient();
  if (!supabase) return { sheet, expenses: [], fines: [], market: [], deposits: sheet.members.reduce((s, m) => s + m.deposits, 0), trend: [], rent: [] };

  const [exp, fin, mkt, dep, periods, rentBoard] = await Promise.all([
    supabase
      .from("shared_expenses")
      .select("id, expense_date, description, amount, status, bill_image_path, expense_categories(code, name_bn)")
      .eq("period_id", period.id)
      .is("voided_at", null)
      .order("expense_date"),
    supabase
      .from("fines")
      .select("id, fine_date, reason, amount, members!fines_member_id_fkey(full_name)")
      .eq("period_id", period.id)
      .is("voided_at", null)
      .order("fine_date"),
    supabase
      .from("market_days")
      .select("id, market_date, actual_amount, status, market_shoppers(status, members!market_shoppers_member_id_fkey(full_name))")
      .eq("period_id", period.id)
      .is("deleted_at", null)
      .order("market_date"),
    supabase.from("deposits").select("amount").eq("period_id", period.id).is("voided_at", null),
    supabase.from("billing_periods").select("id, year, month").order("year", { ascending: false }).order("month", { ascending: false }).limit(12),
    supabase.rpc("rent_month_board", { p_year: period.year, p_month: period.month }),
  ]);

  const ids = (periods.data ?? []).map((p) => p.id);
  const [mAll, eAll] = ids.length
    ? await Promise.all([
        supabase.from("market_days").select("period_id, actual_amount").in("period_id", ids).in("status", ["done", "approved"]).is("deleted_at", null),
        supabase.from("shared_expenses").select("period_id, amount").in("period_id", ids).is("voided_at", null),
      ])
    : [{ data: [] }, { data: [] }];
  const sumBy = (rows: { period_id: string; amount?: number | null; actual_amount?: number | null }[] | null) => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) m.set(r.period_id, (m.get(r.period_id) ?? 0) + Number(r.amount ?? r.actual_amount ?? 0));
    return m;
  };
  const mBy = sumBy(mAll.data as never);
  const eBy = sumBy(eAll.data as never);

  return {
    sheet,
    expenses: (exp.data ?? []).map((e) => {
      const c = e.expense_categories as unknown as { code: string; name_bn: string } | null;
      return { id: e.id, date: e.expense_date, category: c?.name_bn ?? "অন্যান্য", code: c?.code ?? "misc", description: e.description, amount: Number(e.amount), status: e.status, image: e.bill_image_path };
    }),
    fines: (fin.data ?? []).map((f) => ({
      id: f.id, date: f.fine_date, reason: f.reason, amount: Number(f.amount),
      name: (f.members as unknown as { full_name: string } | null)?.full_name ?? "",
    })),
    market: (mkt.data ?? []).map((d) => ({
      id: d.id, date: d.market_date, amount: d.actual_amount == null ? null : Number(d.actual_amount), status: d.status,
      shoppers: ((d.market_shoppers ?? []) as unknown as { status: string; members: { full_name: string } | null }[])
        .filter((s) => s.status !== "replaced")
        .map((s) => s.members?.full_name ?? "")
        .filter(Boolean),
    })),
    deposits: (dep.data ?? []).reduce((s, d) => s + Number(d.amount), 0),
    rent: (rentBoard.data ?? []).map((r) => ({
      name: r.full_name, mode: r.rent_mode, isPaid: r.is_paid, paidOn: r.paid_on, hasDue: r.has_due_entry, arrears: r.arrears_months,
    })),
    trend: (periods.data ?? [])
      .map((p) => ({ year: p.year, month: p.month, market: mBy.get(p.id) ?? 0, extra: eBy.get(p.id) ?? 0 }))
      .reverse(),
  };
}
