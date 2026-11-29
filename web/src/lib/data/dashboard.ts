import "server-only";
import { createClient } from "@/lib/supabase/server";
import { computePeriod, type MemberResult, type PeriodResult } from "@/lib/calc/period";
import { todayBD } from "@/lib/format";
import type { Period } from "./viewer";

export const DEMO_MEMBERS = [
  "Fahim", "Ariful", "Younus", "Sagor", "Nisan", "Nurujjaman", "Hasinur", "Tonmoy", "Sourov",
  "Sabbir", "Jahid", "Safi", "Manik", "Mahir", "Mujahid", "Jomir", "Adil", "Sohag",
].map((name) => ({ id: `demo-${name.toLowerCase()}`, name }));

/** Deterministic demo numbers so the dashboard can be previewed before a database exists. */
function rand(seed: number) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function demoSheet(daysSoFar: number): PeriodResult {
  return computePeriod({
    rules: { minBillableMeals: 14, guestMealSurcharge: 5 },
    marketTotal: Math.round(daysSoFar * 18 * 0.85 * 88),
    extraTotal: 11_250,
    riceUsedPots: null,
    members: DEMO_MEMBERS.map((m, i) => {
      const meals = Math.round(daysSoFar * (0.65 + rand(i + 1) * 0.33) * 2) / 2; // ≤ 1 per day
      return {
        id: m.id, name: m.name, fullMonth: true,
        opening: [0, 150, -200, 320, -80][i % 5], riceOpening: [0, 2, -1.5, 3][i % 4],
        meals, guestMeals: i % 6 === 0 ? 1 : 0, riceCount: meals * 2,
        deposits: [2000, 2500, 3000, 1500][i % 4] + (i % 3 === 0 ? 1500 : 0),
        riceDeposits: [20, 25, 30][i % 3], fines: i === 4 ? 50 : 0,
        roomRent: 0, otherCharges: 0, adjustments: 0, riceAdjustments: 0,
      };
    }),
  });
}

function rowToResult(r: Record<string, unknown>): MemberResult {
  const n = (k: string) => Number(r[k] ?? 0);
  return {
    id: String(r.member_id), name: String(r.full_name),
    opening: n("opening_balance"), deposits: n("deposits"), ownMeals: n("own_meals"),
    billableMeals: n("billable_meals"), guestMeals: n("guest_meals"), mealCost: n("meal_cost"),
    guestCost: n("guest_cost"), extraShare: n("extra_share"), fines: n("fines"), roomRent: n("room_rent"),
    otherCharges: n("other_charges"), adjustments: n("adjustments"), totalCost: n("total_cost"),
    closing: n("closing_balance"), riceOpening: n("rice_opening"), riceDeposit: n("rice_deposit"),
    riceUsed: n("rice_used"), riceClosing: n("rice_closing"),
  };
}

/** The month's statement for every member — the same rows the database closes with. */
export async function getPeriodSheet(period: Period): Promise<PeriodResult> {
  const supabase = await createClient();
  if (!supabase) {
    const today = todayBD();
    const days = today >= period.endsOn ? Number(period.endsOn.slice(8)) : Number(today.slice(8));
    return demoSheet(days);
  }
  const { data, error } = await supabase.rpc("compute_period", { p_period: period.id });
  if (error) throw error;
  const rows = (data ?? []) as Record<string, unknown>[];
  const first = rows[0] ?? {};
  const members = rows.map(rowToResult);
  const charged = members.reduce((s, m) => s + m.mealCost + m.guestCost, 0);
  return {
    totalMarket: Number(first.total_market ?? 0),
    totalMeals: Number(first.total_meals ?? 0),
    mealRate: Number(first.meal_rate ?? 0),
    totalExtra: Number(first.total_extra ?? 0),
    memberCount: Number(first.member_count ?? 0),
    extraPerMember: Number(first.extra_per_member ?? 0),
    ricePerCount: Number(first.rice_per_count ?? 1),
    roundingDifference: charged - Number(first.total_market ?? 0),
    members,
  };
}

function addDaysIso(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export type MyDuty = {
  kind: "cleaning" | "market";
  date: string;
  detail: string;
  /** assigned | waiting (reported, not yet approved) | approved | missed */
  status: string;
  /** market day id or cleaning duty id */
  id?: string;
  /** toilet id (cleaning) */
  toiletId?: number;
  /** market_shoppers.id (market) */
  shopperId?: string;
};

/** Upcoming toilet duties, and every market day of this month for the member (done ones included). */
export async function getMyDuties(memberId: string): Promise<MyDuty[]> {
  const supabase = await createClient();
  const today = todayBD();
  if (!supabase) {
    return [
      { kind: "market", date: today, detail: "Adil-এর সঙ্গে", status: "assigned" },
      { kind: "cleaning", date: "2026-12-03", detail: "টয়লেট ২", status: "assigned" },
    ];
  }
  const monthStart = `${today.slice(0, 7)}-01`;
  const since = addDaysIso(monthStart, -92); // earlier months: kept while still not done
  const [cleaning, market] = await Promise.all([
    supabase
      .from("cleaning_duties")
      .select("id, duty_date, status, approved_at, toilet_id, toilets!cleaning_duties_toilet_id_fkey(code)")
      .eq("member_id", memberId)
      .gte("duty_date", since)
      .neq("status", "reassigned")
      .neq("status", "cancelled")
      .order("duty_date", { ascending: false })
      .limit(60),
    supabase
      .from("market_shoppers")
      .select("id, status, market_days!inner(id, market_date, status, deleted_at, market_shoppers(member_id, status, members!market_shoppers_member_id_fkey(full_name)))")
      .eq("member_id", memberId)
      .in("status", ["assigned", "done", "missed"])
      .gte("market_days.market_date", since)
      .is("market_days.deleted_at", null),
  ]);
  type Day = { id: string; market_date: string; status: string; market_shoppers: { member_id: string; status: string; members: { full_name: string } | null }[] };
  const duties: MyDuty[] = [
    ...(cleaning.data ?? [])
      // this month: everything; earlier months: only what is still not done
      .filter((c) => c.duty_date >= monthStart || c.status === "missed" || c.status === "assigned")
      .map((c) => ({
        kind: "cleaning" as const,
        id: c.id as string,
        toiletId: c.toilet_id as number,
        date: c.duty_date as string,
        detail: `টয়লেট ${String((c.toilets as unknown as { code: string } | null)?.code ?? "").slice(2)}`,
        status: c.status === "done" ? (c.approved_at ? "approved" : "waiting") : (c.status as string),
      })),
    ...(market.data ?? []).map((m) => {
      const day = m.market_days as unknown as Day;
      const others = day.market_shoppers
        .filter((s) => s.member_id !== memberId && ["assigned", "done"].includes(s.status))
        .map((s) => s.members?.full_name)
        .filter(Boolean);
      const status = day.status === "approved" ? "approved" : day.status === "done" ? "waiting" : m.status === "missed" ? "missed" : "assigned";
      return { kind: "market" as const, id: day.id, shopperId: m.id as string, date: day.market_date, detail: others.length ? `${others.join(", ")}-এর সঙ্গে` : "", status };
    }),
  ];
  return duties
    .filter((d) => d.date >= monthStart || d.status === "missed" || d.status === "assigned")
    .sort((a, b) => b.date.localeCompare(a.date)); // newest first
}

export type MealRow = {
  memberId: string;
  name: string;
  lunch: boolean; // দুপুরে খেয়েছে (½ মিল)
  night: boolean; // রাত + সকালে খেয়েছে (½ মিল)
  guestLunch: number; // দুপুরে কয়জন গেস্ট
  guestNight: number; // রাতে কয়জন গেস্ট
  potLunch: number; // এই সদস্য দুপুরে সাধারণত কত পট চাল খান
  potNight: number; // রাত ও সকালে কত পট
  riceLunch: number; // আজ দুপুরে চাল (পট)
  riceNight: number; // আজ রাত ও সকালে চাল (পট)
  /** money or rice owed past the limit (from member_holds) */
  hold?: { periodId: string; meal: boolean; rice: boolean; money: number; rice_due: number; allowMeal: boolean; allowRice: boolean };
};

/** Every active boarder with their entry for one day (missing entry = didn't eat, no guests). */
export async function getMealDay(date: string): Promise<{ rows: MealRow[]; demo: boolean }> {
  const supabase = await createClient();
  if (!supabase) {
    const day = Number(date.slice(8));
    return {
      demo: true,
      rows: DEMO_MEMBERS.map((m, i) => ({
        memberId: m.id,
        name: m.name,
        lunch: rand(i + day) > 0.15,
        night: rand(i * 7 + day) > 0.1,
        guestLunch: 0,
        guestNight: i === 3 ? 1 : 0,
        potLunch: 1,
        potNight: 1,
        riceLunch: 1,
        riceNight: 1,
      })),
    };
  }
  const [members, entries, guests, rice] = await Promise.all([
    supabase
      .from("members")
      .select("id, full_name, rice_lunch_pots, rice_night_pots")
      .eq("member_type", "boarder")
      .lte("joined_on", date)
      .or(`left_on.is.null,left_on.gte.${date}`)
      .order("display_order"),
    supabase.from("meal_entries").select("member_id, lunch, night").eq("meal_date", date),
    supabase.from("guest_meals").select("host_member_id, slot, count").eq("meal_date", date),
    supabase.from("rice_entries").select("member_id, count, lunch_pots, night_pots").eq("entry_date", date),
  ]);
  const { data: per } = await supabase.from("billing_periods").select("id").lte("starts_on", date).gte("ends_on", date).maybeSingle();
  const { data: holds } = per ? await supabase.rpc("member_holds", { p_period: per.id }) : { data: null };
  const holdBy = new Map((holds ?? []).map((h) => [h.member_id, h]));
  const riceBy = new Map((rice.data ?? []).map((r) => [r.member_id, r]));
  const byMember = new Map((entries.data ?? []).map((e) => [e.member_id, e]));
  const guestCount = (id: string, slot: "lunch" | "night") =>
    Number((guests.data ?? []).find((g) => g.host_member_id === id && g.slot === slot)?.count ?? 0);
  return {
    demo: false,
    rows: (members.data ?? []).map((m) => {
      const lunch = Number(byMember.get(m.id)?.lunch ?? 0) > 0;
      const night = Number(byMember.get(m.id)?.night ?? 0) > 0;
      const potLunch = Number(m.rice_lunch_pots ?? 1);
      const potNight = Number(m.rice_night_pots ?? 1);
      const r = riceBy.get(m.id);
      // typed on this day? (older rows only have the total)
      let riceLunch = lunch ? potLunch : 0;
      let riceNight = night ? potNight : 0;
      if (r) {
        if (r.lunch_pots != null || r.night_pots != null) {
          riceLunch = Number(r.lunch_pots ?? 0);
          riceNight = Number(r.night_pots ?? 0);
        } else {
          riceNight = Math.min(Number(r.count), riceNight);
          riceLunch = Number(r.count) - riceNight;
        }
      }
      return {
        memberId: m.id, name: m.full_name, lunch, night,
        guestLunch: guestCount(m.id, "lunch"), guestNight: guestCount(m.id, "night"),
        potLunch, potNight, riceLunch, riceNight,
        hold: (() => {
          const h = holdBy.get(m.id);
          return h && per
            ? { periodId: per.id, meal: h.meal_held, rice: h.rice_held, money: Number(h.money_due), rice_due: Number(h.rice_due), allowMeal: h.allow_meal, allowRice: h.allow_rice }
            : undefined;
        })(),
      };
    }),
  };
}
