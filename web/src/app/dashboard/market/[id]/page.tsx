import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Loading } from "@/components/loading";
import { PrintActions } from "@/components/print-actions";
import { PrintSheet } from "@/components/print-sheet";
import { Avatar, Badge, Card, Notice, PageHeader } from "@/components/ui";
import { getGroceryItems, getMarketDay, getMarketMenu, MARKET_STATUS } from "@/lib/data/market";
import { canWrite, getCurrentPeriod, getViewer, isManager } from "@/lib/data/viewer";
import { dateBn, qty } from "@/lib/format";
import { ApproveButton, UnapproveButton } from "../market-buttons";
import { MarketSheet, type SheetRow } from "./market-sheet";

export const metadata: Metadata = { title: "বাজার শিট" };

async function SheetContent({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, viewer] = await Promise.all([params, getViewer()]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [data, items, menu] = await Promise.all([getMarketDay(id), getGroceryItems(), getMarketMenu(id)]);
  if (!data) notFound();
  const { day, lines } = data;
  const period = await getCurrentPeriod(day.date);

  const isShopper = day.shoppers.some((s) => s.memberId === viewer.memberId && s.status === "assigned");
  // ordinary members open only their own market days (others' amounts are on the website's expense page)
  if (!isManager(viewer) && !viewer.demo && !day.shoppers.some((s) => s.memberId === viewer.memberId)) notFound();
  const managerCan = canWrite(viewer, period) && (day.status === "planned" || day.status === "done");
  const editable = managerCan || (isShopper && day.status === "planned");
  const canComplete = day.status === "planned" && editable;

  // The 42 items of the paper form, then anything extra that was bought.
  const byItem = new Map(lines.filter((l) => l.groceryItemId).map((l) => [l.groceryItemId!, l]));
  const fmt = (n: number | null) => (n == null ? "" : String(n));
  const rate = (q: number | null, a: number | null) => (q && a ? String(Math.round((a / q) * 100) / 100) : "");
  const rows: SheetRow[] = [
    ...items.map((g) => {
      const l = byItem.get(g.id);
      return {
        key: `g${g.id}`, groceryItemId: g.id, name: g.name, qty: fmt(l?.qty ?? null), unit: l?.unit ?? g.unit ?? "",
        rate: rate(l?.qty ?? null, l?.amount ?? null), amount: fmt(l?.amount ?? null),
        plannedQty: l?.plannedQty ?? null, plannedAmount: l?.plannedAmount ?? null,
      };
    }),
    ...lines
      .filter((l) => !l.groceryItemId)
      .map((l, i) => ({
        key: `c${i}`, groceryItemId: null, name: l.name, qty: fmt(l.qty), unit: l.unit ?? "", rate: rate(l.qty, l.amount), amount: fmt(l.amount),
        plannedQty: l.plannedQty, plannedAmount: l.plannedAmount,
      })),
  ];

  return (
    <PrintSheet id="market-sheet" title="দৈনিক বাজার তালিকা" subtitle={dateBn(day.date, true)} className="space-y-6">
      <Link href="/dashboard/market" className="btn-ghost -ml-3 print:hidden">
        <ArrowLeft className="size-4" /> সব বাজার
      </Link>

      <div className="print:hidden">
        <PageHeader title="দৈনিক বাজার তালিকা" subtitle={`আলিফ ছাত্রাবাস, মির্জাপুর, দিনাজপুর — ${dateBn(day.date, true)}`}>
          <Badge tone={MARKET_STATUS[day.status].tone}>{MARKET_STATUS[day.status].label}</Badge>
          {isManager(viewer) && day.status === "done" && <ApproveButton dayId={day.id} />}
          {isManager(viewer) && canWrite(viewer, period) && day.status === "approved" && <UnapproveButton dayId={day.id} />}
        </PageHeader>
        <PrintActions target="market-sheet" fileName={`bazar-${day.date}`} className="mt-3" />
      </div>

      <Card>
        <dl className="grid gap-4 sm:grid-cols-4 print:grid-cols-4">
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted">বাজারকারী</dt>
            <dd className="mt-1 flex flex-wrap gap-3">
              {day.shoppers.map((s) => (
                <span key={s.id} className="inline-flex items-center gap-2 font-semibold text-navy">
                  <Avatar name={s.name} size="sm" /> {s.name}
                </span>
              ))}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">মোট মিল: দুপুর (বেটি সহ)</dt>
            <dd className="mt-1 text-xl font-bold text-navy">{day.lunchMeals == null ? "—" : qty(day.lunchMeals)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">মোট মিল: রাত (বেটি সহ)</dt>
            <dd className="mt-1 text-xl font-bold text-navy">{day.nightMeals == null ? "—" : qty(day.nightMeals)}</dd>
          </div>
        </dl>
        {day.note && <p className="mt-4 text-sm text-slate">{day.note}</p>}
      </Card>

      {menu.days.length > 0 && (
        <Card title="এই বাজারের মেনু" description={`${menu.days.length} দিনের রান্না — নিচের তালিকা এই মেনু থেকে বানানো; না পেলে বা অন্য কিছু কিনলে বদলে লিখুন`}>
          <div className="grid gap-3 sm:grid-cols-2">
            {menu.days.map((m) => (
              <div key={m.date} className={`rounded-2xl p-4 ${m.fixed ? "bg-amber/10 ring-1 ring-amber/30" : "bg-canvas"}`}>
                <p className="font-semibold text-navy">{dateBn(m.date, true)}{m.fixed && <span className="ml-2 text-xs font-bold text-amber-700">ফিক্সড মিল</span>}</p>
                <dl className="mt-2 space-y-1 text-sm">
                  <div className="flex gap-2"><dt className="w-20 shrink-0 text-muted">দুপুর</dt><dd className="font-medium">{m.lunch.join(", ") || "—"}</dd></div>
                  <div className="flex gap-2"><dt className="w-20 shrink-0 text-muted">রাত</dt><dd className="font-medium">{m.night.join(", ") || "—"}</dd></div>
                  {m.breakfast.length > 0 && <div className="flex gap-2"><dt className="w-20 shrink-0 text-muted">পরদিন সকাল</dt><dd>{m.breakfast.join(", ")}</dd></div>}
                </dl>
              </div>
            ))}
          </div>
          {menu.daily.length > 0 && <p className="mt-3 text-xs text-muted">প্রতিদিন: {menu.daily.join(", ")}</p>}
        </Card>
      )}

      {!editable && day.status === "planned" && <Notice>শুধু এই দিনের বাজারকারী বা ম্যানেজার তালিকা লিখতে পারবেন।</Notice>}
      {day.status === "approved" && (
        <Notice tone="ok">
          ম্যানেজার {day.approvedBy ?? ""} এই বাজার অনুমোদন করেছেন।{" "}
          {isManager(viewer) ? "বদলাতে হলে উপরে ‘অনুমোদন তুলুন’ চেপে ঠিক করুন, তারপর আবার অনুমোদন দিন।" : "কিছু ভুল থাকলে ম্যানেজারকে জানান — তিনি অনুমোদন তুলে ঠিক করবেন।"}
        </Notice>
      )}

      <MarketSheet
        dayId={day.id}
        initial={rows}
        editable={editable}
        canComplete={canComplete}
        advance={day.advance}
        approval={day.status === "approved" ? `অনুমোদিত${day.approvedBy ? ` — ${day.approvedBy}` : ""}` : `${MARKET_STATUS[day.status].label} (এখনো অনুমোদন হয়নি)`}
        approved={day.status === "approved"}
      />

      <div className="hidden grid-cols-2 gap-16 pt-16 text-center text-sm print:grid print-keep">
        <p className="border-t border-text pt-2">বাজারকারীর স্বাক্ষর</p>
        <p className="border-t border-text pt-2">ম্যানেজারের স্বাক্ষর</p>
      </div>
    </PrintSheet>
  );
}

export default function MarketSheetPage(props: Parameters<typeof SheetContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <SheetContent {...props} />
    </Suspense>
  );
}
