import { Suspense } from "react";
import { Loading } from "@/components/loading";
import type { Metadata } from "next";
import Link from "next/link";
import { getMealDay } from "@/lib/data/dashboard";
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
