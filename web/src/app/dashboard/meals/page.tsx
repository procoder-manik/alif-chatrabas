import { Suspense } from "react";
import { Loading } from "@/components/loading";
import type { Metadata } from "next";
import Link from "next/link";
import { getMealDay, getPeriodSheet } from "@/lib/data/dashboard";
import { createClient } from "@/lib/supabase/server";
import { MealTotals, type MealTotal } from "./meal-totals";
import { getCurrentPeriod, getViewer, isManager } from "@/lib/data/viewer";
import { dateBn, todayBD } from "@/lib/format";
import { MealSheet } from "./meal-sheet";

export const metadata: Metadata = { title: "মিল এন্ট্রি" };
function shift(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function MealsPageContent({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const [{ date: param }, viewer] = await Promise.all([searchParams, getViewer()]);
  const today = todayBD(); // after the request-time read above, never prerendered
  const date = param && /^\d{4}-\d{2}-\d{2}$/.test(param) && param <= today ? param : today;

  const [period, day] = await Promise.all([getCurrentPeriod(date), getMealDay(date)]);
  const isAdmin = viewer.roles.includes("admin");
  const editable = Boolean(period) && (isAdmin || (isManager(viewer) && period?.status === "open"));

  // month so far, per member (own and guest apart, hand fixes included)
  let totals: MealTotal[] = [];
  let days = 31;
  let info: { mealDays: number; min: number; active: boolean; totalMeals: number; rate: number } | null = null;
  if (period) {
    const supabase = await createClient();
    const [sheet, adj, md] = await Promise.all([
      getPeriodSheet(period),
      supabase ? supabase.from("meal_adjustments").select("member_id, own_meals, guest_meals").eq("period_id", period.id) : Promise.resolve({ data: [] as { member_id: string; own_meals: number; guest_meals: number }[] }),
      supabase ? supabase.rpc("period_meal_days", { p_period: period.id }) : Promise.resolve({ data: [] as { meal_days: number; min_meals: number; min_active: boolean }[] }),
    ]);
    const d0 = md.data?.[0];
    info = {
      mealDays: Number(d0?.meal_days ?? 0), min: Number(d0?.min_meals ?? 14), active: Boolean(d0?.min_active),
      totalMeals: sheet.totalMeals, rate: sheet.mealRate,
    };
    const adjBy = new Map((adj.data ?? []).map((a) => [a.member_id, a]));
    days = Math.round((Date.parse(period.endsOn) - Date.parse(period.startsOn)) / 86_400_000) + 1;
    totals = sheet.members.map((x) => ({
      memberId: x.id, name: x.name, own: x.ownMeals, guest: x.guestMeals, billable: x.billableMeals,
      ownAdj: Number(adjBy.get(x.id)?.own_meals ?? 0), guestAdj: Number(adjBy.get(x.id)?.guest_meals ?? 0),
    }));
  }

  return (
    <main>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-2xl font-bold text-navy sm:text-3xl">
            মিলের খাতা
          </h1>
          <p className="mt-1 text-sm text-muted">{dateBn(date, true)}</p>
        </div>
        <nav aria-label="তারিখ" className="flex flex-wrap items-center gap-2">
          <Link href={`?date=${shift(date, -1)}`} className="btn-outline text-sm">
            আগের দিন
          </Link>
          <form className="flex items-center gap-2">
            <label className="sr-only" htmlFor="meal-date">তারিখ বাছুন</label>
            <input id="meal-date" type="date" name="date" defaultValue={date} max={today} className="field h-10 w-auto py-1" />
            <button className="btn-outline text-sm">দেখুন</button>
          </form>
          {date < today && (
            <Link href={`?date=${shift(date, 1)}`} className="btn-outline text-sm">
              পরের দিন
            </Link>
          )}
        </nav>
      </div>

      {!period && <p className="mt-6 text-lg text-due">এই তারিখের মাস এখনো খোলা হয়নি।</p>}
      {period && period.status !== "open" && (
        <p className="mt-6 rounded-card bg-highlight px-4 py-3">এই মাস বন্ধ হয়ে গেছে। {isAdmin ? "আপনি অ্যাডমিন, তাই বদলাতে পারবেন; বদলের পর মাসটি আবার বন্ধ করতে হবে।" : "পরিবর্তন শুধু অ্যাডমিন করতে পারবেন।"}</p>
      )}
      {!isManager(viewer) && <p className="mt-6 text-muted">মিল এন্ট্রি করেন মিল ম্যানেজার। আপনি শুধু দেখতে পারবেন।</p>}

      <div className="mt-6 max-w-5xl">
        <MealSheet key={date} date={date} initial={day.rows} editable={editable} />
      </div>

      {period && totals.length > 0 && (
        <section aria-labelledby="month-meals" className="mt-10 max-w-6xl">
          <h2 id="month-meals" className="display text-xl font-bold text-navy sm:text-2xl">এ মাসে এখন পর্যন্ত কে কত মিল</h2>
          <p className="mb-4 mt-1 text-sm text-muted">
            প্রতিদিনের খাতা থেকে নিজে থেকে গোনা — নিজের মিল ও গেস্ট মিল আলাদা।{editable && " কোনো দিন বাদ পড়লে কার্ডের ✏️ চেপে সঠিক মোট বসান; মাসের হিসাব ও মিল রেট নিজে থেকে বদলাবে।"}
          </p>
          {info && (
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-card border border-rule bg-sheet px-4 py-3">
                <p className="text-sm text-muted">মিল চলেছে (বাজারের দিন)</p>
                <p className="display text-2xl font-bold tabular-nums text-ink">{info.mealDays} দিন</p>
                <p className={`mt-0.5 text-xs ${info.active ? "text-credit" : "text-muted"}`}>
                  {info.active ? `ন্যূনতম ${info.min} মিল চালু — কম খেলেও ${info.min} ধরা হচ্ছে` : `${info.min} দিন বাজার হলে সবার ন্যূনতম ${info.min} মিল ধরা হবে (আর ${Math.max(info.min - info.mealDays, 0)} দিন)`}
                </p>
              </div>
              <div className="rounded-card border border-rule bg-sheet px-4 py-3">
                <p className="text-sm text-muted">মোট মিল (হিসাবে)</p>
                <p className="display text-2xl font-bold tabular-nums text-ink">{Number.isInteger(info.totalMeals) ? info.totalMeals : info.totalMeals.toFixed(1)}</p>
                <p className="mt-0.5 text-xs text-muted">সবার নিজের মিল (বা ন্যূনতম) + গেস্ট মিল</p>
              </div>
              <div className="rounded-card border border-ink bg-ink px-4 py-3 text-white">
                <p className="text-sm text-white/75">মিল রেট</p>
                <p className="display text-2xl font-bold tabular-nums">৳{info.rate.toFixed(2)}</p>
                <p className="mt-0.5 text-xs text-white/75">মোট বাজার ÷ মোট মিল</p>
              </div>
            </div>
          )}
          <MealTotals rows={totals} periodId={period.id} days={days} editable={editable} />
        </section>
      )}
    </main>
  );
}

export default function MealsPage(props: Parameters<typeof MealsPageContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <MealsPageContent {...props} />
    </Suspense>
  );
}
