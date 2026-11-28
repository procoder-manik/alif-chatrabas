import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Period } from "@/lib/data/viewer";

export type MarketStatus = "planned" | "done" | "approved" | "missed" | "cancelled";

export type MarketDay = {
  id: string;
  date: string;
  status: MarketStatus;
  lunchMeals: number | null;
  nightMeals: number | null;
  advance: number | null;
  actual: number | null;
  note: string | null;
  shoppers: { id: string; memberId: string; name: string; status: string }[];
  itemCount: number;
  approvedBy: string | null;
};

export type GroceryItem = { id: number; name: string; unit: string | null; estPrice: number | null };
export type SheetLine = {
  groceryItemId: number | null; name: string; qty: number | null; unit: string | null; amount: number | null;
  /** from the menu: what this market day should buy */
  plannedQty: number | null; plannedAmount: number | null;
};

export type MenuDay = { date: string; fixed: boolean; breakfast: string[]; lunch: string[]; night: string[] };

export const MARKET_STATUS: Record<MarketStatus, { label: string; tone: "ok" | "warn" | "due" | "muted" | "ink" }> = {
  planned: { label: "বাকি", tone: "warn" },
  done: { label: "সম্পন্ন", tone: "ink" },
  approved: { label: "অনুমোদিত", tone: "ok" },
  missed: { label: "মিস", tone: "due" },
  cancelled: { label: "বাতিল", tone: "muted" },
};

type Row = {
  id: string; market_date: string; status: MarketStatus; lunch_meals: number | null; night_meals: number | null;
  advance_amount: number | null; actual_amount: number | null; note: string | null;
  approver: { full_name: string } | null;
  market_shoppers: { id: string; member_id: string; status: string; members: { full_name: string } | null }[];
  market_items: { count: number }[];
};

const SELECT =
  "id, market_date, status, lunch_meals, night_meals, advance_amount, actual_amount, note, " +
  "approver:members!market_days_approved_by_fkey(full_name), " +
  "market_shoppers(id, member_id, status, members!market_shoppers_member_id_fkey(full_name)), market_items(count)";

function toDay(r: Row): MarketDay {
  const n = (v: number | null) => (v == null ? null : Number(v));
  return {
    id: r.id, date: r.market_date, status: r.status, lunchMeals: n(r.lunch_meals), nightMeals: n(r.night_meals),
    advance: n(r.advance_amount), actual: n(r.actual_amount), note: r.note,
    shoppers: (r.market_shoppers ?? [])
      .filter((s) => s.status !== "reassigned" && s.status !== "cancelled")
      .map((s) => ({ id: s.id, memberId: s.member_id, name: s.members?.full_name ?? "", status: s.status })),
    itemCount: r.market_items?.[0]?.count ?? 0,
    approvedBy: r.approver?.full_name ?? null,
  };
}

export async function getMarketDays(period: Period): Promise<MarketDay[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("market_days")
    .select(SELECT)
    .eq("period_id", period.id)
    .is("deleted_at", null)
    .order("market_date");
  if (error) throw error;
  return ((data ?? []) as unknown as Row[]).map(toDay);
}

export type TrashedDay = { id: string; date: string; status: MarketStatus; deletedAt: string; deletedBy: string | null; shoppers: string[] };

/** Days moved to the trash this month: can be restored or deleted for good. */
export async function getTrashedDays(period: Period): Promise<TrashedDay[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("market_days")
    .select("id, market_date, status, deleted_at, deleter:members!market_days_deleted_by_fkey(full_name), market_shoppers(note, members!market_shoppers_member_id_fkey(full_name))")
    .eq("period_id", period.id)
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });
  return (data ?? []).map((d) => ({
    id: d.id,
    date: d.market_date,
    status: d.status,
    deletedAt: d.deleted_at!,
    deletedBy: (d.deleter as unknown as { full_name: string } | null)?.full_name ?? null,
    shoppers: ((d.market_shoppers ?? []) as unknown as { note: string | null; members: { full_name: string } | null }[])
      .filter((s) => s.note === "trash")
      .map((s) => s.members?.full_name ?? ""),
  }));
}

export async function getMarketDay(id: string): Promise<{ day: MarketDay; lines: SheetLine[]; periodId: string } | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase.from("market_days").select(`${SELECT}, period_id`).eq("id", id).maybeSingle();
  if (!data) return null;
  const { data: items } = await supabase
    .from("market_items")
    .select("grocery_item_id, custom_name, qty, unit, amount, planned_qty, planned_amount, grocery_items(name_bn)")
    .eq("market_day_id", id);
  return {
    day: toDay(data as unknown as Row),
    periodId: (data as unknown as { period_id: string }).period_id,
    lines: (items ?? []).map((i) => ({
      groceryItemId: i.grocery_item_id,
      name: i.custom_name ?? (i.grocery_items as unknown as { name_bn: string } | null)?.name_bn ?? "",
      qty: i.qty == null ? null : Number(i.qty),
      unit: i.unit,
      amount: i.amount == null ? null : Number(i.amount),
      plannedQty: i.planned_qty == null ? null : Number(i.planned_qty),
      plannedAmount: i.planned_amount == null ? null : Number(i.planned_amount),
    })),
  };
}

/** The dishes of each date this market day buys for (from the menu template). */
export async function getMarketMenu(dayId: string): Promise<{ days: MenuDay[]; daily: string[] }> {
  const supabase = await createClient();
  if (!supabase) return { days: [], daily: [] };
  const { data: span } = await supabase.rpc("market_day_span", { p_day: dayId });
  const dates = (span ?? []).map((s) => s.d);
  const menus = await Promise.all(dates.map((d) => supabase.rpc("menu_for_date", { p_date: d })));
  let daily: string[] = [];
  const days = dates.map((date, i) => {
    const rows = menus[i].data ?? [];
    daily = rows.filter((r) => r.slot === "daily").map((r) => r.name);
    const pick = (slot: string) => rows.filter((r) => r.slot === slot).map((r) => r.name);
    return { date, fixed: rows.some((r) => r.day_no === 8), breakfast: pick("breakfast"), lunch: pick("lunch"), night: pick("night") };
  });
  return { days, daily };
}

export async function getGroceryItems(): Promise<GroceryItem[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("grocery_items").select("id, name_bn, unit, est_price").eq("is_active", true).order("sort_order");
  return (data ?? []).map((g) => ({ id: g.id, name: g.name_bn, unit: g.unit, estPrice: g.est_price == null ? null : Number(g.est_price) }));
}

export async function getActiveMembers(): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("members").select("id, full_name").eq("member_type", "boarder").eq("status", "active").order("display_order");
  return (data ?? []).map((m) => ({ id: m.id, name: m.full_name }));
}
