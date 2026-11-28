import { Suspense } from "react";
import type { Metadata } from "next";
import { Eye, EyeOff, Plus, ShoppingBasket } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { ActionForm, Submit } from "@/components/forms";
import { Loading } from "@/components/loading";
import { Badge, Card, Empty, Notice, PageHeader } from "@/components/ui";
import { getCurrentPeriod, getViewer, isTop } from "@/lib/data/viewer";
import { MenuEditor, type MenuRow } from "./menu-editor";
import { createClient } from "@/lib/supabase/server";
import { taka } from "@/lib/format";
import { saveGroceryItem, toggleGroceryItem } from "./actions";

export const metadata: Metadata = { title: "গ্রোসারি ও মেনু" };


async function GroceryContent() {
  const viewer = await getViewer();
  const canEdit = !viewer.demo && (isTop(viewer) || viewer.roles.includes("meal_manager"));
  const supabase = await createClient();
  if (!supabase || viewer.demo) return <div className="space-y-6"><PageHeader title="গ্রোসারি ও মেনু" /><Notice>ডেমো মোড — ডাটাবেস যুক্ত হলে দেখাবে।</Notice></div>;

  const [{ data: tpl }, { data: items }, period] = await Promise.all([
    supabase.from("menu_template_items").select("day_no, slot, grocery_item_id, qty, unit, amount").order("sort_order").order("id"),
    supabase.from("grocery_items").select("id, name_bn, unit, est_price, is_active, sort_order").order("is_active", { ascending: false }).order("sort_order").order("id"),
    getCurrentPeriod(),
  ]);
  const menuByDay: Record<number, MenuRow[]> = {};
  for (const t of tpl ?? []) {
    (menuByDay[t.day_no] ??= []).push({ slot: t.slot, groceryItemId: t.grocery_item_id, qty: t.qty == null ? null : Number(t.qty), unit: t.unit, amount: Number(t.amount) });
  }
  const active = (items ?? []).filter((i) => i.is_active);
  const hidden = (items ?? []).filter((i) => !i.is_active);

  return (
    <div className="space-y-6">
      <PageHeader title="গ্রোসারি ও মেনু" subtitle="সপ্তাহের মেনু আর বাজারের তালিকার আইটেম ও আনুমানিক দাম" />
      {!canEdit && <Notice>মেনু ও তালিকা বদলান অ্যাডমিন, মেস মনিটর বা এ মাসের মিল ম্যানেজার; আপনি দেখতে পারবেন।</Notice>}

      <Card
        title="মেনু ও প্রতিদিনের বাজারের তালিকা"
        description="এখান থেকেই প্রতিটি বাজারের জিনিসের তালিকা নিজে থেকে তৈরি হয়। দুপুরে মাংস-মাছ পালা করে, রাতে উল্টোটা বা ডিম; ১৪ তারিখ ফিক্সড মিল। বাজারকারী তালিকা দেখে কিনবেন, না পেলে বদলে লিখবেন।"
      >
        <MenuEditor menu={menuByDay} items={active.map((i) => ({ id: i.id, name: i.name_bn }))} canEdit={canEdit} periodId={period?.id ?? null} />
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
