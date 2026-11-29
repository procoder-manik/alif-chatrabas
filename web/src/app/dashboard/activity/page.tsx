import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ChevronDown, PencilLine, Plus, Trash2 } from "lucide-react";
import { Loading } from "@/components/loading";
import { Card, Empty, Notice, PageHeader } from "@/components/ui";
import { getViewer, isTop } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "কার্যক্রম লগ" };

const TABLE_BN: Record<string, string> = {
  meal_entries: "মিল", guest_meals: "গেস্ট মিল", market_days: "বাজার", market_shoppers: "বাজারের দায়িত্ব", market_items: "বাজারের আইটেম",
  deposits: "জমা", shared_expenses: "খরচ ও বিল", fines: "জরিমানা", member_charges: "চার্জ", balance_adjustments: "সমন্বয়",
  opening_balances: "আগের জের", rice_entries: "চাল", cleaning_duties: "টয়লেট পরিষ্কার", billing_periods: "মাস", members: "সদস্য",
  member_private: "গোপন তথ্য", role_assignments: "দায়িত্ব", mess_rules: "নিয়ম", mess_settings: "সেটিংস", cash_handovers: "হস্তান্তর",
  dev_fund_txns: "উন্নয়ন ফান্ড", room_assignments: "রুম বরাদ্দ", room_rent_rates: "রুম ভাড়ার হার", rent_payments: "রুম ভাড়া",
  mess_contacts: "মালিক ও খালা", role_requests: "দায়িত্বের অনুরোধ", member_link_requests: "নিবন্ধন", weekly_menu: "মেনু", rooms: "রুম",
  feasts: "ফিস্ট", feast_participants: "ফিস্টের অংশগ্রহণ", grocery_items: "গ্রোসারি", notices: "নোটিশ", gallery_albums: "গ্যালারি",
};
const ACTION = {
  INSERT: { label: "যোগ", icon: Plus, cls: "bg-emerald/10 text-emerald-600" },
  UPDATE: { label: "বদল", icon: PencilLine, cls: "bg-brand-50 text-brand-600" },
  DELETE: { label: "মুছে ফেলা", icon: Trash2, cls: "bg-danger/10 text-danger" },
} as const;
const SKIP = new Set(["updated_at", "created_at", "id"]);
const FILTERS = ["meal_entries", "market_days", "deposits", "shared_expenses", "fines", "members", "role_assignments", "rent_payments", "cleaning_duties", "billing_periods"];

const show = (v: unknown) => (v == null || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v).slice(0, 40) : String(v).slice(0, 40));
const when = (iso: string) => new Date(iso).toLocaleString("bn-BD-u-nu-latn", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Which fields changed (UPDATE), or a short description of the row (INSERT/DELETE). */
function summary(action: string, oldD: Record<string, unknown> | null, newD: Record<string, unknown> | null) {
  if (action === "UPDATE" && oldD && newD) {
    return Object.keys(newD)
      .filter((k) => !SKIP.has(k) && JSON.stringify(oldD[k]) !== JSON.stringify(newD[k]))
      .slice(0, 4)
      .map((k) => `${k}: ${show(oldD[k])} → ${show(newD[k])}`);
  }
  const d = newD ?? oldD ?? {};
  return ["full_name", "title", "title_bn", "amount", "reason", "description", "meal_date", "market_date", "duty_date", "status", "role"]
    .filter((k) => d[k] != null && d[k] !== "")
    .slice(0, 3)
    .map((k) => `${k}: ${show(d[k])}`);
}

async function ActivityContent({ searchParams }: { searchParams: Promise<{ t?: string; before?: string }> }) {
  const [{ t, before }, viewer] = await Promise.all([searchParams, getViewer()]);
  if (!isTop(viewer)) return <div className="space-y-6"><PageHeader title="কার্যক্রম লগ" /><Notice>শুধু অ্যাডমিন ও মেস মনিটর দেখতে পারেন।</Notice></div>;
  const supabase = await createClient();
  if (!supabase || viewer.demo) return <div className="space-y-6"><PageHeader title="কার্যক্রম লগ" /><Notice>ডেমো মোড — ডাটাবেস যুক্ত হলে দেখাবে।</Notice></div>;
  const table = t && TABLE_BN[t] ? t : undefined;
  const beforeId = before && /^\d+$/.test(before) ? Number(before) : undefined;
  const { data } = await supabase.rpc("activity_log", { p_table: table, p_limit: 60, p_before: beforeId } as never);
  const rows = (data ?? []) as { id: number; occurred_at: string; actor: string; table_name: string; action: keyof typeof ACTION; old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null }[];
  const last = rows.at(-1);
  const q = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
    const s = p.toString();
    return `/dashboard/activity${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader title="কার্যক্রম লগ" subtitle="কে কখন কী যোগ করেছেন, বদলেছেন বা মুছেছেন — প্রতিটি টাকা ও মিলের পরিবর্তন" />
      <nav aria-label="ধরন" className="flex flex-wrap gap-2">
        <Link href={q({})} className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${!table ? "bg-brand text-white" : "border border-line bg-white text-ink-soft"}`}>সব</Link>
        {FILTERS.map((f) => (
          <Link key={f} href={q({ t: f })} className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${table === f ? "bg-brand text-white" : "border border-line bg-white text-ink-soft"}`}>{TABLE_BN[f]}</Link>
        ))}
      </nav>

      <Card flush>
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((r) => {
              const a = ACTION[r.action] ?? ACTION.UPDATE;
              const lines = summary(r.action, r.old_data, r.new_data);
              return (
                <li key={r.id} className="flex gap-3 px-5 py-3.5">
                  <span className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full ${a.cls}`}><a.icon className="size-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-semibold text-navy">{r.actor}</span>{" "}
                      <span className="text-slate">{TABLE_BN[r.table_name] ?? r.table_name} — {a.label}</span>
                    </p>
                    {lines.length > 0 && (
                      <ul className="mt-1 space-y-0.5 font-mono text-[0.72rem] text-muted">
                        {lines.map((l, i) => <li key={i} className="break-all">{l}</li>)}
                      </ul>
                    )}
                  </div>
                  <time className="shrink-0 text-xs text-muted" dateTime={r.occurred_at}>{when(r.occurred_at)}</time>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="p-5"><Empty icon={Activity} title="কোনো কার্যক্রম পাওয়া যায়নি" /></div>
        )}
      </Card>
      {rows.length === 60 && last && (
        <Link href={q({ t: table, before: String(last.id) })} className="btn-outline mx-auto flex w-fit"><ChevronDown className="size-4" /> আরও আগের</Link>
      )}
    </div>
  );
}

export default function ActivityPage(props: Parameters<typeof ActivityContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <ActivityContent {...props} />
    </Suspense>
  );
}
