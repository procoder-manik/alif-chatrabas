import "server-only";
import { readSocials, type Socials } from "@/lib/media";
import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAnonClient } from "@/lib/supabase/anon";
import { todayBD } from "@/lib/format";

export type HomeStats = {
  activeMembers: number;
  totalRooms: number;
  monthMeals: number;
  todayLunch: number;
  todayNight: number;
  monthMarket: number;
  mealRate: number | null;
};
export type Duty = { date: string; toilet: string; name: string; status: string };
export type TodayMarket = { date: string; status: string; amount: number | null; shoppers: string[] };
export type MarketSlot = { date: string; status: string; shoppers: string[] };
export type Bill = { amount: number; dueDate: string | null; status: "paid" | "unpaid"; paidOn: string | null };
export type Notice = { titleBn: string; titleEn: string | null; priority: string };
export type MemberCard = {
  id: string;
  name: string;
  type: string;
  status: "active" | "past";
  photo: string | null;
  institution: string | null;
  education: string | null;
  roles: string[];
  isMealManager: boolean;
  bio: string | null;
  socials: Socials;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  bloodGroup: string | null;
  homeAddress: string | null;
  joinedOn: string | null;
  leftOn?: string | null;
  /** members-only: rent late or older months unpaid */
  rentDue?: boolean;
  /** members-only: toilet turns passed without being done */
  cleaningDue?: number;
};

export type HomeData = {
  demo: boolean;
  /** Bangladesh date the data was read for */
  today: string;
  stats: HomeStats;
  duties: Duty[];
  market: TodayMarket[];
  marketSchedule: MarketSlot[];
  bill: Bill | null;
  notices: Notice[];
};

const MEMBERS = [
  "Fahim", "Ariful", "Younus", "Sagor", "Nisan", "Nurujjaman", "Hasinur", "Tonmoy", "Sourov",
  "Sabbir", "Jahid", "Safi", "Manik", "Mahir", "Mujahid", "Jomir", "Adil", "Sohag",
];
const SCHEDULE: [string, string, string, string][] = [
  ["2026-11-05", "Fahim", "Ariful", "Younus"],
  ["2026-11-12", "Sagor", "Nisan", "Nurujjaman"],
  ["2026-11-19", "Hasinur", "Tonmoy", "Sourov"],
  ["2026-11-26", "Sabbir", "Jahid", "Safi"],
  ["2026-12-03", "Manik", "Mahir", "Mujahid"],
  ["2026-12-10", "Jomir", "Adil", "Sohag"],
];

/** Shown only while no Supabase project is connected; the UI marks it as demo data. */
function demoHome(): HomeData {
  const today = todayBD();
  const duties = SCHEDULE.flatMap(([date, a, b, c]) =>
    [a, b, c].map((name, i) => ({ date, toilet: `T-${i + 1}`, name, status: date < today ? "done" : "assigned" })),
  ).filter((d) => d.date >= addDays(today, -7));
  return {
    demo: true,
    today,
    stats: { activeMembers: 18, totalRooms: 6, monthMeals: 812.5, todayLunch: 16, todayNight: 17.5, monthMarket: 36_480, mealRate: 44.93 },
    duties,
    market: [{ date: today, status: "planned", amount: null, shoppers: ["Mahir", "Adil"] }],
    marketSchedule: [-2, 0, 2, 4, 6, 8].map((o, i) => ({
      date: addDays(today, o),
      status: o < 0 ? "approved" : "planned",
      shoppers: [MEMBERS[(i * 3) % MEMBERS.length]],
    })),
    bill: { amount: 3718, dueDate: "2026-12-05", status: "unpaid", paidOn: null },
    notices: [
      { titleBn: "১৪ ডিসেম্বর মাসিক ফিস্ট — মেনু ঠিক করতে মিল ম্যানেজারকে জানান", titleEn: "Monthly feast on 14 December", priority: "normal" },
      { titleBn: "বিদ্যুৎ বিল ৫ ডিসেম্বরের মধ্যে জমা দিতে হবে", titleEn: "Electricity bill due 5 December", priority: "high" },
    ],
  };
}

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Public home data, cached for a minute and shared by every visitor (saves clear it early). */
export async function getHomeData(): Promise<HomeData> {
  "use cache";
  cacheLife("minutes");
  cacheTag("public");
  const supabase = createAnonClient();
  if (!supabase) return demoHome();

  const [stats, duties, market, bill, notices, schedule] = await Promise.all([
    supabase.rpc("public_home_stats").single(),
    supabase.rpc("public_cleaning_schedule").limit(60),
    supabase.rpc("public_today_market"),
    supabase.rpc("public_electricity_bill").maybeSingle(),
    supabase.rpc("public_ticker"),
    supabase.rpc("public_market_schedule"),
  ]);
  const s = stats.data;
  return {
    demo: false,
    today: todayBD(),
    stats: {
      activeMembers: s?.active_members ?? 0,
      totalRooms: s?.total_rooms ?? 0,
      monthMeals: Number(s?.month_meals ?? 0),
      todayLunch: Number(s?.today_lunch ?? 0),
      todayNight: Number(s?.today_night ?? 0),
      monthMarket: Number(s?.month_market ?? 0),
      mealRate: s?.current_meal_rate == null ? null : Number(s.current_meal_rate),
    },
    duties: (duties.data ?? []).map((d) => ({ date: d.duty_date, toilet: d.toilet, name: d.full_name, status: d.status })),
    market: (market.data ?? []).map((m) => ({
      date: m.market_date, status: m.status, amount: m.actual_amount == null ? null : Number(m.actual_amount), shoppers: m.shoppers ?? [],
    })),
    marketSchedule: (schedule.data ?? []).map((x) => ({ date: x.market_date, status: x.status, shoppers: x.shoppers ?? [] })),
    bill: bill.data
      ? { amount: Number(bill.data.amount), dueDate: bill.data.due_date, status: bill.data.status, paidOn: bill.data.paid_on }
      : null,
    notices: (notices.data ?? []).map((n) => ({ titleBn: n.title_bn, titleEn: n.title_en, priority: n.priority })),
  };
}

/**
 * Member cards for the public site. Signed-in members of the mess get the full directory
 * (contact, blood group, home); visitors get contact details only where the member allowed it.
 */
export async function getMemberCards(): Promise<{ demo: boolean; signedIn: boolean; verified?: boolean; members: MemberCard[] }> {
  const supabase = await createClient();
  if (!supabase) {
    return {
      demo: true,
      signedIn: false,
      verified: true,
      members: MEMBERS.map((name, i) => ({
        id: String(i), name, type: "boarder", status: "active", photo: null, institution: null, education: null,
        roles: [], isMealManager: name === "Ariful", bio: null, socials: {}, phone: null, whatsapp: null, email: null,
        bloodGroup: null, homeAddress: null, joinedOn: null,
      })),
    };
  }
  // The member list is for verified members only: a login that an admin has not linked to a profile sees nothing.
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return { demo: false, signedIn: false, members: [] };
  const [{ data }, { data: flags }, { data: gone }] = await Promise.all([
    supabase.rpc("member_directory"), supabase.rpc("member_flags"),
    supabase.from("members").select("id, left_on").eq("status", "past"),
  ]);
  const flagBy = new Map((flags ?? []).map((f) => [f.member_id, f]));
  const leftBy = new Map((gone ?? []).map((g) => [g.id, g.left_on]));
  return {
    demo: false, signedIn: true, verified: Boolean(data?.length),
    members: (data ?? []).map((m) => ({ ...toCard(m), rentDue: flagBy.get(m.id)?.rent_due ?? false, cleaningDue: flagBy.get(m.id)?.cleaning_due ?? 0, leftOn: leftBy.get(m.id) ?? null })),
  };
}

type CardRow = {
  id: string; full_name: string; member_type: string; status: string; photo_path: string | null; institution: string | null;
  education: string | null; current_roles: string[] | null; is_current_meal_manager: boolean; bio: string | null; socials: unknown;
  phone: string | null; whatsapp: string | null; email: string | null; blood_group: string | null; home_address: string | null; joined_on: string | null;
};
const toCard = (m: CardRow): MemberCard => ({
  id: m.id, name: m.full_name, type: m.member_type, status: m.status as MemberCard["status"], photo: m.photo_path,
  institution: m.institution, education: m.education, roles: m.current_roles ?? [], isMealManager: m.is_current_meal_manager,
  bio: m.bio, socials: readSocials(m.socials), phone: m.phone, whatsapp: m.whatsapp, email: m.email,
  bloodGroup: m.blood_group, homeAddress: m.home_address, joinedOn: m.joined_on,
});

export type BillRecord = {
  id: string; year: number; month: number; amount: number; dueDate: string | null; status: "paid" | "unpaid";
  paidOn: string | null; description: string | null; image: string | null;
};

/** Electricity bills, newest month first (the website's bill page and the home card). */
export async function getBills(): Promise<BillRecord[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("public");
  const supabase = createAnonClient();
  if (!supabase) return [];
  const { data } = await supabase.rpc("public_electricity_bills");
  return (data ?? []).map((b) => ({
    id: b.id, year: b.year, month: b.month, amount: Number(b.amount), dueDate: b.due_date, status: b.status,
    paidOn: b.paid_on, description: b.description, image: b.bill_image_path,
  }));
}

export type Leader = { role: string; name: string; photo: string | null; since: string };

/** People holding a role today: meal manager, monitor, online and development manager. */
export async function getLeaders(): Promise<Leader[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("public");
  const supabase = createAnonClient();
  if (!supabase) return [];
  const { data } = await supabase.rpc("public_manager_history");
  return (data ?? []).filter((h) => h.is_current).map((h) => ({ role: h.role, name: h.full_name, photo: h.photo_path, since: h.starts_on }));
}

export type MessContact = {
  id: string; kind: "owner" | "khala" | "other"; name: string; title: string | null; phone: string | null;
  address: string | null; note: string | null; photo: string | null; since: string | null;
};

export async function getMessContacts(): Promise<MessContact[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("public");
  const supabase = createAnonClient();
  if (!supabase) return [];
  const { data } = await supabase.rpc("public_mess_contacts");
  return (data ?? []).map((c) => ({
    id: c.id, kind: c.kind as MessContact["kind"], name: c.name, title: c.title_bn, phone: c.phone,
    address: c.address, note: c.note, photo: c.photo_path, since: c.since,
  }));
}

export type ContactNumber = { label: string; number: string; whatsapp?: boolean; public?: boolean };
export type SiteInfo = {
  name: string; address: string | null; location: string | null; mapUrl: string | null; logo: string | null; numbers: ContactNumber[];
  /** loading screen shows a line of Allah's names (admin can turn off) */
  showAllahNames: boolean;
};

/** Address, map, logo and the contact numbers marked public — edited on the dashboard settings page. */
export async function getSiteInfo(): Promise<SiteInfo> {
  "use cache";
  cacheLife("minutes");
  cacheTag("public");
  const fallback: SiteInfo = { name: "আলিফ ছাত্রাবাস", address: "মির্জাপুর, দিনাজপুর", location: null, mapUrl: null, logo: null, numbers: [], showAllahNames: true };
  const supabase = createAnonClient();
  if (!supabase) return fallback;
  const { data } = await supabase.rpc("public_site_info").maybeSingle();
  if (!data) return fallback;
  return {
    name: data.name_bn || fallback.name,
    address: data.address_bn || fallback.address,
    location: data.location_text,
    mapUrl: data.map_url,
    logo: data.logo_path,
    numbers: Array.isArray(data.numbers) ? (data.numbers as ContactNumber[]).filter((n) => n?.number) : [],
    showAllahNames: data.show_allah_names ?? true,
  };
}

/** Everyone holding a role today, as a signed-in member sees it (visitors get only monitor and online manager). */
export async function getLeadersForMember(): Promise<Leader[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.rpc("public_manager_history");
  return (data ?? []).filter((h) => h.is_current).map((h) => ({ role: h.role, name: h.full_name, photo: h.photo_path, since: h.starts_on }));
}
