import { Suspense } from "react";
import type { Metadata } from "next";
import { ChefHat, Eye, EyeOff, Moon, Plus, ShoppingBasket, Sun } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { ActionForm, Submit } from "@/components/forms";
import { Loading } from "@/components/loading";
import { Badge, Card, Empty, Notice, PageHeader } from "@/components/ui";
import { getViewer, isTop } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { taka, todayBD } from "@/lib/format";
import { saveGroceryItem, saveMenu, toggleGroceryItem } from "./actions";

export const metadata: Metadata = { title: "গ্রোসারি ও মেনু" };

const DAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];

async function GroceryContent() {
  const viewer = await getViewer();
  const canEdit = !viewer.demo && (isTop(viewer) || viewer.roles.includes("meal_manager"));
  const supabase = await createClient();
  if (!supabase || viewer.demo) return <div className="space-y-6"><PageHeader title="গ্রোসারি ও মেনু" /><Notice>ডেমো মোড — ডাটাবেস যুক্ত হলে দেখাবে।</Notice></div>;

  const [{ data: menu }, { data: items }] = await Promise.all([
    supabase.from("weekly_menu").select("weekday, slot, dishes"),
    supabase.from("grocery_items").select("id, name_bn, unit, est_price, is_active, sort_order").order("is_active", { ascending: false }).order("sort_order").order("id"),
  ]);
  const dish = (d: number, slot: string) => menu?.find((m) => m.weekday === d && m.slot === slot)?.dishes ?? "";
  const todayIdx = new Date(`${todayBD()}T00:00:00Z`).getUTCDay();
  const active = (items ?? []).filter((i) => i.is_active);
  const hidden = (items ?? []).filter((i) => !i.is_active);

  return (
    <div className="space-y-6">
      <PageHeader title="গ্রোসারি ও মেনু" subtitle="সপ্তাহের মেনু আর বাজারের তালিকার আইটেম ও আনুমানিক দাম" />
      {!canEdit && <Notice>মেনু ও তালিকা বদলান অ্যাডমিন, মেস মনিটর বা এ মাসের মিল ম্যানেজার; আপনি দেখতে পারবেন।</Notice>}

      <Card title="সাপ্তাহিক মেনু" description="প্রতিদিন দুপুর ও রাতে কী রান্না হবে">
        {canEdit ? (
          <ActionForm action={saveMenu} keep className="space-y-3">
            <div className="grid gap-3">
              {DAYS.map((name, d) => (
                <div key={d} className={`grid items-center gap-2 rounded-2xl p-3 sm:grid-cols-[8rem_1fr_1fr] ${d === todayIdx ? "bg-brand-50 ring-1 ring-brand/20" : "bg-canvas/60"}`}>
                  <p className="font-semibold text-navy">{name}{d === todayIdx && <span className="ml-2 text-xs font-medium text-brand-600">আজ</span>}</p>
                  <label className="relative block">
                    <Sun className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-amber" aria-hidden />
                    <input name={`m-${d}-lunch`} defaultValue={dish(d, "lunch")} maxLength={200} className="field pl-9" placeholder="দুপুর: যেমন ভাত, মুরগি, ডাল" aria-label={`${name} দুপুর`} />
                  </label>
                  <label className="relative block">
                    <Moon className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-brand" aria-hidden />
                    <input name={`m-${d}-night`} defaultValue={dish(d, "night")} maxLength={200} className="field pl-9" placeholder="রাত: যেমন ভাত, মাছ, সবজি" aria-label={`${name} রাত`} />
                  </label>
                </div>
              ))}
            </div>
            <Submit><ChefHat className="size-4" /> মেনু সংরক্ষণ করুন</Submit>
          </ActionForm>
        ) : (
          <ul className="divide-y divide-line">
            {DAYS.map((name, d) => (
              <li key={d} className={`grid gap-1 py-3 sm:grid-cols-[8rem_1fr_1fr] ${d === todayIdx ? "font-semibold" : ""}`}>
                <span className="text-navy">{name}</span>
                <span className="flex items-center gap-2 text-sm"><Sun className="size-4 text-amber" /> {dish(d, "lunch") || "—"}</span>
                <span className="flex items-center gap-2 text-sm"><Moon className="size-4 text-brand" /> {dish(d, "night") || "—"}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="বাজারের আইটেম" description={`${active.length}টি চালু আইটেম — আনুমানিক দাম দিলে বাজারের বাজেট বোঝা সহজ হয়`} flush>
        {active.length ? (
          <ul className="divide-y divide-line">
            {active.map((i) => (
              <li key={i.id} className="px-5 py-3">
                {canEdit ? (
                  <ActionForm action={saveGroceryItem} keep className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={i.id} />
                    <input name="name_bn" defaultValue={i.name_bn} className="field h-9 min-w-36 flex-1" aria-label="নাম" />
                    <input name="unit" defaultValue={i.unit ?? ""} className="field h-9 w-24" placeholder="একক" aria-label="একক" />
                    <input name="est_price" type="number" min={0} step="any" defaultValue={i.est_price ?? ""} className="field h-9 w-28" placeholder="দাম ৳" aria-label="আনুমানিক দাম" />
                    <Submit className="btn-outline h-9 px-3 text-xs">সংরক্ষণ</Submit>
                    <ActionButton run={toggleGroceryItem.bind(null, i.id, false)} title="তালিকা থেকে লুকান"><EyeOff className="size-3.5" /> লুকান</ActionButton>
                  </ActionForm>
                ) : (
                  <p className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium text-ink">{i.name_bn}{i.unit && <span className="ml-1 text-muted">({i.unit})</span>}</span>
                    <span className="tabular-nums text-slate">{i.est_price == null ? "—" : `${taka(Number(i.est_price))}${i.unit ? ` / ${i.unit}` : ""}`}</span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-5"><Empty icon={ShoppingBasket} title="কোনো আইটেম নেই" /></div>
        )}
        {canEdit && (
          <div className="border-t border-line bg-canvas/50 px-5 py-4">
            <ActionForm action={saveGroceryItem} className="flex flex-wrap items-center gap-2">
              <input name="name_bn" required className="field h-9 min-w-36 flex-1" placeholder="নতুন আইটেম, যেমন: পেঁয়াজ" aria-label="নতুন আইটেমের নাম" />
              <input name="unit" className="field h-9 w-24" placeholder="কেজি" aria-label="একক" />
              <input name="est_price" type="number" min={0} step="any" className="field h-9 w-28" placeholder="দাম ৳" aria-label="আনুমানিক দাম" />
              <Submit className="btn-primary h-9 px-4"><Plus className="size-4" /> যোগ করুন</Submit>
            </ActionForm>
          </div>
        )}
      </Card>

      {canEdit && hidden.length > 0 && (
        <Card title="লুকানো আইটেম">
          <ul className="flex flex-wrap gap-2">
            {hidden.map((i) => (
              <li key={i.id} className="flex items-center gap-1 rounded-full bg-canvas py-1 pl-3 pr-1 text-sm">
                <Badge tone="muted">{i.name_bn}</Badge>
                <ActionButton run={toggleGroceryItem.bind(null, i.id, true)} title="আবার চালু করুন"><Eye className="size-3.5" /></ActionButton>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

export default function GroceryPage() {
  return (
    <Suspense fallback={<Loading />}>
      <GroceryContent />
    </Suspense>
  );
}
