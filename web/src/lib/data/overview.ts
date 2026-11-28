import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getPeriodSheet } from "@/lib/data/dashboard";
import type { Period } from "@/lib/data/viewer";
import type { PeriodResult } from "@/lib/calc/period";

export type DayPoint = { day: number; meals: number; market: number; deposits: number };
export type Activity = { at: string; who: string | null; table: string; action: string };
export type RecentDeposit = { date: string; name: string; amount: number };
export type RecentMarket = { date: string; status: string; amount: number | null; shoppers: string[] };
export type UpcomingDuty = { date: string; toilet: string; name: string; status: string };

export type Overview = {
  sheet: PeriodResult;
  activeMembers: number;
  pastMembers: number;
  totalDeposits: number;
  outstanding: number;
  outstandingCount: number;
  paidExpenses: number;
  cashInHand: number;
  days: DayPoint[];
  recentDeposits: RecentDeposit[];
  recentMarket: RecentMarket[];
  upcomingDuties: UpcomingDuty[];
  activity: Activity[] | null; // null = viewer may not read the audit log
};

const TABLE_BN: Record<string, string> = {
  meal_entries: "মিল", guest_meals: "গেস্ট মিল", deposits: "জমা", market_days: "বাজার", shared_expenses: "খরচ",
  fines: "জরিমানা", members: "সদস্য", billing_periods: "মাস", mess_rules: "নিয়ম", role_assignments: "দায়িত্ব",
  cleaning_duties: "টয়লেট", member_charges: "চার্জ", mess_settings: "সেটিংস",
};
const ACTION_BN: Record<string, string> = { INSERT: "যোগ", UPDATE: "বদল", DELETE: "মুছে ফেলা", CLOSE: "মাস বন্ধ", REOPEN: "মাস আবার খোলা" };

export const describeActivity = (a: Activity) => `${TABLE_BN[a.table] ?? a.table} — ${ACTION_BN[a.action] ?? a.action}`;

export async function getOverview(period: Period, canSeeAudit: boolean): Promise<Overview> {
  const sheet = await getPeriodSheet(period);
  const supabase = await createClient();
  const lastDay = Number(period.endsOn.slice(8));
  const days: DayPoint[] = Array.from({ length: lastDay }, (_, i) => ({ day: i + 1, meals: 0, market: 0, deposits: 0 }));
  const totalDeposits = sheet.members.reduce((s, m) => s + m.deposits, 0);
  const negatives = sheet.members.filter((m) => m.closing < 0);
  const outstanding = negatives.reduce((s, m) => s - m.closing, 0);

  if (!supabase) {
    // Demo: spread the demo month's totals over the days so far (clearly labelled demo in the shell).
    const today = Math.min(lastDay, Number(new Date(Date.now() + 6 * 3600_000).toISOString().slice(8, 10)));
    days.slice(0, today).forEach((d, i) => {
      d.meals = Math.round((sheet.totalMeals / today) * (0.85 + ((i * 7) % 5) / 15));
      d.market = i % 2 === 0 ? Math.round((sheet.totalMarket / today) * 2 * (0.8 + (i % 3) / 10)) : 0;
      d.deposits = i % 4 === 0 ? Math.round(totalDeposits / Math.ceil(today / 4)) : 0;
    });
    return {
      sheet, activeMembers: sheet.memberCount, pastMembers: 0, totalDeposits, outstanding, outstandingCount: negatives.length,
      paidExpenses: sheet.totalExtra, cashInHand: totalDeposits - sheet.totalMarket - sheet.totalExtra, days,
      recentDeposits: [], recentMarket: [], upcomingDuties: [], activity: canSeeAudit ? [] : null,
    };
  }

  const [members, meals, guests, market, deposits, expenses, duties, audit] = await Promise.all([
    supabase.from("members").select("status").eq("member_type", "boarder"),
    supabase.from("meal_entries").select("meal_date, lunch, night").eq("period_id", period.id),
    supabase.from("guest_meals").select("meal_date, count").eq("period_id", period.id),
    supabase
      .from("market_days")
      .select("market_date, status, actual_amount, market_shoppers(status, members(full_name))")
      .eq("period_id", period.id)
      .order("market_date", { ascending: false }),
    supabase
      .from("deposits")
      .select("deposited_on, amount, members!deposits_member_id_fkey(full_name)")
      .eq("period_id", period.id)
      .is("voided_at", null)
      .order("deposited_on", { ascending: false }),
    supabase.from("shared_expenses").select("amount").eq("period_id", period.id).eq("status", "paid").is("voided_at", null),
    supabase.rpc("public_cleaning_schedule"),
    canSeeAudit
      ? supabase.from("audit_log").select("occurred_at, table_name, action, actor_member").order("occurred_at", { ascending: false }).limit(8)
      : Promise.resolve({ data: null }),
  ]);

  const dayOf = (iso: string) => Number(iso.slice(8, 10)) - 1;
  for (const m of meals.data ?? []) days[dayOf(m.meal_date)].meals += Number(m.lunch) + Number(m.night);
  for (const g of guests.data ?? []) days[dayOf(g.meal_date)].meals += Number(g.count) * 0.5;
  for (const m of market.data ?? []) if (m.status === "done" || m.status === "approved") days[dayOf(m.market_date)].market += Number(m.actual_amount ?? 0);
  for (const d of deposits.data ?? []) days[dayOf(d.deposited_on)].deposits += Number(d.amount);

  const paidExpenses = (expenses.data ?? []).reduce((s, e) => s + Number(e.amount), 0);
  const nameById = new Map(sheet.members.map((m) => [m.id, m.name]));

  return {
    sheet,
    activeMembers: (members.data ?? []).filter((m) => m.status === "active").length,
    pastMembers: (members.data ?? []).filter((m) => m.status === "past").length,
    totalDeposits,
    outstanding,
    outstandingCount: negatives.length,
    paidExpenses,
    cashInHand: totalDeposits - sheet.totalMarket - paidExpenses,
    days,
    recentDeposits: (deposits.data ?? []).slice(0, 6).map((d) => ({
      date: d.deposited_on,
      amount: Number(d.amount),
      name: (d.members as unknown as { full_name: string } | null)?.full_name ?? "",
    })),
    recentMarket: (market.data ?? []).slice(0, 6).map((m) => ({
      date: m.market_date,
      status: m.status,
      amount: m.actual_amount == null ? null : Number(m.actual_amount),
      shoppers: ((m.market_shoppers ?? []) as unknown as { status: string; members: { full_name: string } | null }[])
        .filter((s) => s.status !== "reassigned" && s.status !== "cancelled")
        .map((s) => s.members?.full_name ?? ""),
    })),
    upcomingDuties: (duties.data ?? [])
      .filter((d) => d.status === "assigned")
      .slice(0, 6)
      .map((d) => ({ date: d.duty_date, toilet: d.toilet, name: d.full_name, status: d.status })),
    activity: audit.data
      ? audit.data.map((a) => ({
          at: a.occurred_at,
          table: a.table_name,
          action: a.action,
          who: a.actor_member ? (nameById.get(a.actor_member) ?? null) : null,
        }))
      : null,
  };
}
