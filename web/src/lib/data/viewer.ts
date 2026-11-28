import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { todayBD } from "@/lib/format";

export type Role = "admin" | "monitor" | "online_manager" | "meal_manager" | "dev_manager" | "member";

export type Viewer = {
  demo: boolean;
  memberId: string;
  name: string;
  /** avatars/<path> or null */
  photo: string | null;
  roles: Role[];
};

export type Period = { id: string; year: number; month: number; status: string; startsOn: string; endsOn: string };

export const MANAGER_ROLES: Role[] = ["admin", "monitor", "meal_manager", "online_manager"];
export const isManager = (v: Viewer) => v.roles.some((r) => MANAGER_ROLES.includes(r));

const DEMO_VIEWER: Viewer = { demo: true, memberId: "demo-ariful", name: "Ariful", photo: null, roles: ["meal_manager", "member"] };

/**
 * The signed-in member. Redirects to /login when signed out and to /pending when the login
 * is not linked to a member profile yet (PRD 6.1). Demo viewer while no database is connected.
 */
export const getViewer = cache(async (): Promise<Viewer> => {
  const supabase = await createClient();
  if (!supabase) return DEMO_VIEWER;

  // The proxy has already refreshed the session; verify the token locally, then one database call.
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/login");

  const { data: me } = await supabase.rpc("viewer_context").maybeSingle();
  if (!me) redirect("/login");
  if (!me.member_id) redirect("/pending");
  return { demo: false, memberId: me.member_id, name: me.full_name ?? "", photo: me.photo_path ?? null, roles: (me.roles ?? []) as Role[] };
});

export const getCurrentPeriod = cache(async (day?: string): Promise<Period | null> => {
  const supabase = await createClient(); // dynamic access first: "today" must not be prerendered
  const date = day ?? todayBD();
  if (!supabase) {
    const [y, m] = date.split("-").map(Number);
    const end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    return { id: "demo-period", year: y, month: m, status: "open", startsOn: `${date.slice(0, 7)}-01`, endsOn: end };
  }
  const { data } = await supabase
    .from("billing_periods")
    .select("id, year, month, status, starts_on, ends_on")
    .lte("starts_on", date)
    .gte("ends_on", date)
    .maybeSingle();
  return data
    ? { id: data.id, year: data.year, month: data.month, status: data.status, startsOn: data.starts_on!, endsOn: data.ends_on! } // generated columns, never null
    : null;
});

/** "?m=2026-11" → that month (or the current month); also returns year/month when no period exists yet. */
export async function resolveMonth(m?: string): Promise<{ period: Period | null; year: number; month: number }> {
  const valid = m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : null;
  const period = await getCurrentPeriod(valid ? `${valid}-01` : undefined);
  if (period) return { period, year: period.year, month: period.month };
  const [y, mo] = (valid ?? todayBD().slice(0, 7)).split("-").map(Number);
  return { period: null, year: y, month: mo };
}

/** UI hint only — the database (RLS) is what actually allows or refuses a write. */
export function canWrite(v: Viewer, p: Period | null) {
  if (!p) return false;
  if (v.roles.includes("admin")) return true;
  return isManager(v) && p.status === "open";
}

/** Admin or mess monitor: can appoint managers, approve members and open months (DB: is_top()). */
export const isTop = (v: Viewer) => v.roles.includes("admin") || v.roles.includes("monitor");

/** Who may approve a new login as a member: admin, monitor or this month's meal manager (DB: can_approve_members()). */
export const canApproveMembers = (v: Viewer) => isTop(v) || v.roles.includes("meal_manager") || v.roles.includes("online_manager");
