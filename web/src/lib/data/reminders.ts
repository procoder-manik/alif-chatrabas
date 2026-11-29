import "server-only";
import { createClient } from "@/lib/supabase/server";
import { canApproveMembers, getCurrentPeriod, type Viewer } from "@/lib/data/viewer";
import { dateBn, monthBn, taka, todayBD } from "@/lib/format";

export type Reminder = { title: string; detail: string; href: string };

/**
 * Account reminders shown in the bell: toilet turns not done; from 3 days before the due day
 * (7th) until paid — this cycle's room rent and the minimum deposit to the meal manager.
 */
export async function getMyReminders(viewer: Viewer): Promise<Reminder[]> {
  if (viewer.demo) return [];
  const supabase = await createClient();
  if (!supabase) return [];
  const today = todayBD();
  const day = Number(today.slice(8, 10));
  const period = await getCurrentPeriod();
  const sixtyDaysAgo = new Date(Date.parse(`${today}T00:00:00Z`) - 60 * 86_400_000).toISOString().slice(0, 10);
  const [{ data: rent }, { data: s }, dep, { data: cleaning }] = await Promise.all([
    supabase.rpc("rent_status"),
    supabase.from("mess_settings").select("rent_due_day, deposit_due_day_1, deposit_due_amount_1").eq("id", 1).single(),
    period
      ? supabase.from("deposits").select("amount").eq("member_id", viewer.memberId).eq("period_id", period.id).is("voided_at", null)
      : Promise.resolve({ data: [] as { amount: number }[] }),
    // my toilet turns that passed without being done
    supabase
      .from("cleaning_duties")
      .select("duty_date, toilets!cleaning_duties_toilet_id_fkey(code)")
      .eq("member_id", viewer.memberId)
      .in("status", ["assigned", "missed"])
      .lt("duty_date", today)
      .gte("duty_date", sixtyDaysAgo)
      .order("duty_date"),
  ]);
  const out: Reminder[] = [];

  // New people waiting for approval — shown first to everyone who can approve them.
  if (canApproveMembers(viewer)) {
    const { data: waiting } = await supabase
      .from("member_link_requests")
      .select("id, email, created_at, members!member_link_requests_member_id_fkey(full_name)")
      .eq("status", "pending")
      .order("created_at");
    for (const w of waiting ?? []) {
      const name = (w.members as unknown as { full_name: string } | null)?.full_name ?? "";
      out.push({
        title: "নতুন সদস্য অনুমোদনের অপেক্ষায়",
        detail: `${w.email ?? "একজন"} নিজেকে ‘${name}’ হিসেবে দাবি করেছেন — অনুমোদন দিন বা বাতিল করুন`,
        href: "/dashboard/members",
      });
    }
  }

  // Managers: reported duties waiting for approval, and duties nobody updated.
  if (viewer.roles.some((r) => r === "admin" || r === "monitor" || r === "meal_manager" || r === "online_manager")) {
    const [{ data: mWait }, { data: cWait }, { data: mLate }, { data: cLate }] = await Promise.all([
      supabase.from("market_days").select("id, market_date").eq("status", "done").is("deleted_at", null).order("market_date"),
      supabase.from("cleaning_duties").select("id").eq("status", "done").is("approved_at", null),
      supabase.from("market_days").select("id").eq("status", "planned").is("deleted_at", null).lt("market_date", today).gte("market_date", sixtyDaysAgo),
      supabase.from("cleaning_duties").select("id").eq("status", "assigned").lt("duty_date", today).gte("duty_date", sixtyDaysAgo),
    ]);
    if (mWait?.length) out.push({ title: `${mWait.length}টি বাজার অনুমোদনের অপেক্ষায়`, detail: "বাজারকারী সম্পন্ন করেছেন — দেখে অনুমোদন দিন বা ফেরত পাঠান", href: mWait.length === 1 ? `/dashboard/market/${mWait[0].id}` : "/dashboard/market" });
    if (cWait?.length) out.push({ title: `${cWait.length}টি টয়লেট পরিষ্কার অনুমোদনের অপেক্ষায়`, detail: "সদস্যরা সম্পন্ন জানিয়েছেন — দেখে অনুমোদন দিন", href: "/dashboard/cleaning" });
    if (mLate?.length) out.push({ title: `${mLate.length}টি বাজার এখনো সম্পন্ন হয়নি`, detail: "তারিখ পেরিয়ে গেছে, কিন্তু বাজারকারী বা ম্যানেজার কিছু লেখেননি", href: "/dashboard/market" });
    const { data: mkWait } = await supabase.from("duty_makeup_requests").select("id").eq("status", "pending");
    if (mkWait?.length) out.push({ title: `${mkWait.length}টি দায়িত্বের তারিখ বদলের আবেদন`, detail: "বাজার বা টয়লেট অন্য তারিখে করার আবেদন — অনুমোদন দিলে জরিমানা হবে না", href: "/dashboard/fines" });
    if (cLate?.length) out.push({ title: `${cLate.length}টি টয়লেট পরিষ্কার চিহ্নিত হয়নি`, detail: "তারিখ পেরিয়ে গেছে — সম্পন্ন, মিস বা বদলি চিহ্নিত করুন", href: "/dashboard/cleaning" });
  }

  for (const c of cleaning ?? []) {
    out.push({
      title: "টয়লেট পরিষ্কার বাকি",
      detail: `${dateBn(c.duty_date)} তারিখে টয়লেট ${String((c.toilets as unknown as { code: string } | null)?.code ?? "").slice(2)} পরিষ্কার করার কথা ছিল — এখনই করে নিন`,
      href: "/dashboard/cleaning",
    });
  }
  const mine = (rent ?? []).find((r) => r.member_id === viewer.memberId);
  const rentDay = s?.rent_due_day ?? 10;
  if (mine && !mine.is_paid && (day >= rentDay - 3 || mine.late)) {
    out.push({
      title: mine.late ? "রুম ভাড়া দেরি হয়ে গেছে" : `${rentDay} তারিখের মধ্যে রুম ভাড়া দিন`,
      detail: `${monthBn(mine.due_month)} ${mine.due_year}-এর ভাড়া ${taka(Number(mine.rent_amount) - Number(mine.paid))} — মেস মনিটরের কাছে`,
      href: "/dashboard/me",
    });
  }
  if (mine && mine.arrears_months > 0) {
    out.push({ title: "আগের মাসের ভাড়া বাকি", detail: `${mine.arrears_months} মাসের মোট ${taka(Number(mine.arrears_amount))}`, href: "/dashboard/me" });
  }
  // From the 25th: remind those who can open months if next month is not open yet (meals stop working on the 1st otherwise)
  const canOpen = viewer.roles.some((r) => r === "admin" || r === "monitor" || r === "meal_manager");
  if (canOpen && day >= 25) {
    const [y, m] = today.split("-").map(Number);
    const ny = m === 12 ? y + 1 : y;
    const nm = m === 12 ? 1 : m + 1;
    const { data: next } = await supabase.from("billing_periods").select("id").eq("year", ny).eq("month", nm).maybeSingle();
    if (!next) {
      out.unshift({
        title: `${monthBn(nm)} মাস এখনো খোলা হয়নি`,
        detail: `১ তারিখের আগে ‘ম্যানেজার’ পাতা থেকে মাস খুলে মিল ম্যানেজার ঠিক করুন — নইলে মিল, বাজার ও জমা লেখা যাবে না`,
        href: "/dashboard/managers",
      });
    }
  }
  const depDay = s?.deposit_due_day_1 ?? 10;
  const need = Number(s?.deposit_due_amount_1 ?? 1000);
  const paid = (dep.data ?? []).reduce((t, d) => t + Number(d.amount), 0);
  if (period && day >= depDay - 3 && day <= depDay && paid < need) {
    out.push({
      title: `${depDay} তারিখের মধ্যে মিল ম্যানেজারকে টাকা দিন`,
      detail: `ন্যূনতম ${taka(need)} (জমা আছে ${taka(paid)}) — বিদ্যুৎ বিলের ভাগও এর মধ্যে`,
      href: "/dashboard/me",
    });
  }
  // Money / rice owed past the limit, and this month's fines (they go away with the month)
  if (period) {
    const [{ data: holds }, { data: fines }] = await Promise.all([
      supabase.rpc("member_holds", { p_period: period.id }),
      supabase.from("fines").select("amount, reason").eq("period_id", period.id).eq("member_id", viewer.memberId).is("voided_at", null),
    ]);
    const me = (holds ?? []).find((h) => h.member_id === viewer.memberId);
    if (me?.meal_held) {
      out.unshift({ title: "আপনার মিল বন্ধ", detail: `মিলের টাকা ${taka(Number(me.money_due))} বাকি — জমা দিলে আবার মিল চলবে`, href: "/dashboard/me" });
    }
    if (me?.rice_held) {
      out.unshift({ title: "আপনার মিলে চাল বন্ধ", detail: `চাল ${Number(me.rice_due)} পট বাকি — চাল জমা না দিলে মিলে চাল দেওয়া হবে না`, href: "/dashboard/me" });
    } else if (me && Number(me.rice_due) > 0) {
      out.push({ title: "চাল বাকি পড়েছে", detail: `${Number(me.rice_due)} পট বাকি — ২০ পটের বেশি হলে মিলে চাল বন্ধ হবে`, href: "/dashboard/me" });
    }
    for (const f of fines ?? []) {
      out.push({ title: `আপনাকে ${taka(Number(f.amount))} জরিমানা করা হয়েছে`, detail: f.reason.replace(/^স্বয়ংক্রিয়: /, ""), href: "/dashboard/me" });
    }
    const canMeals = viewer.roles.some((r) => r === "admin" || r === "monitor" || r === "meal_manager");
    const heldN = (holds ?? []).filter((h) => h.meal_held || h.rice_held).length;
    if (canMeals && heldN) {
      out.push({ title: `${heldN} জনের মিল বা চাল বন্ধ`, detail: "বাকির কারণে — মিলের খাতায় নামের পাশে দেখুন, চাইলে চালু করতে পারবেন", href: "/dashboard/meals" });
    }
  }
  return out;
}
