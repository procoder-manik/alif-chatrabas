import { balanceStatus } from "@/lib/calc/period";
import { getPeriodSheet } from "@/lib/data/dashboard";
import { getViewer, resolveMonth } from "@/lib/data/viewer";
import { monthBn } from "@/lib/format";

/** CSV of the month's statement. UTF-8 BOM so Excel shows Bangla correctly (ARCHITECTURE §7.3). */
export async function GET(request: Request) {
  await getViewer(); // signed-in members only
  const { period } = await resolveMonth(new URL(request.url).searchParams.get("m") ?? undefined);
  if (!period) return new Response("No open month", { status: 404 });
  const sheet = await getPeriodSheet(period);

  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    ["আলিফ ছাত্রাবাস, মির্জাপুর, দিনাজপুর"],
    [`মাসিক হিসাব — ${monthBn(period.month)} ${period.year}`, period.status === "open" ? "চলমান" : "চূড়ান্ত"],
    ["মোট বাজার", sheet.totalMarket, "মোট মিল", sheet.totalMeals, "মিল রেট", sheet.mealRate, "জনপ্রতি অতিরিক্ত", sheet.extraPerMember],
    [],
    [
      "নাম (Name)", "আগের ব্যালেন্স (Opening)", "জমা (Deposit)", "নিজের মিল (Meals)", "বিলযোগ্য মিল (Billable)",
      "গেস্ট মিল (Guest)", "মিল খরচ (Meal cost)", "গেস্ট খরচ (Guest cost)", "অতিরিক্ত (Extra)", "জরিমানা (Fine)",
      "মোট খরচ (Total)", "ব্যালেন্স (Balance)", "অবস্থা (Status)", "চাল জমা (Rice in)", "চাল খরচ (Rice used)", "চাল ব্যালেন্স (Rice bal.)",
    ],
    ...sheet.members.map((m) => [
      m.name, m.opening, m.deposits, m.ownMeals, m.billableMeals, m.guestMeals, m.mealCost, m.guestCost,
      m.extraShare, m.fines, m.totalCost, m.closing, balanceStatus(m.closing).bn,
      m.riceOpening + m.riceDeposit, m.riceUsed, m.riceClosing,
    ]),
  ];
  const body = "﻿" + lines.map((l) => l.map(esc).join(",")).join("\r\n");
  const name = `hisab-${period.year}-${String(period.month).padStart(2, "0")}.csv`;
  return new Response(body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"` },
  });
}
