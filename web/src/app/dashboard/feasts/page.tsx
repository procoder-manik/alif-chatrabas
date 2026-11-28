import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Images, PartyPopper, Plus, Trash2, Users, Wallet } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { ActionForm, Submit } from "@/components/forms";
import { Loading } from "@/components/loading";
import { Badge, Card, Empty, Field, Notice, PageHeader } from "@/components/ui";
import { getViewer, isTop } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { dateBn, taka, todayBD } from "@/lib/format";
import { deleteFeast, saveFeast, saveParticipants } from "./actions";

export const metadata: Metadata = { title: "ফিস্ট" };

const POLICY: Record<string, string> = {
  meal_pool: "মিলের হিসাবে (বাজার খরচের মধ্যে)",
  equal_share: "সবার মধ্যে সমান ভাগ",
  participants: "শুধু যাঁরা অংশ নিচ্ছেন",
};

type FeastRow = {
  id: string; title: string; feast_date: string; menu: string | null; budget: number | null; cost_policy: string; album_id: string | null;
  feast_participants: { member_id: string; guest_count: number }[];
};

async function FeastsContent() {
  const viewer = await getViewer();
  const canEdit = !viewer.demo && (isTop(viewer) || viewer.roles.includes("meal_manager"));
  const supabase = await createClient();
  if (!supabase || viewer.demo) return <div className="space-y-6"><PageHeader title="ফিস্ট" /><Notice>ডেমো মোড — ডাটাবেস যুক্ত হলে দেখাবে।</Notice></div>;
  const today = todayBD();

  const [{ data: feasts }, { data: members }, { data: albums }] = await Promise.all([
    supabase.from("feasts").select("id, title, feast_date, menu, budget, cost_policy, album_id, feast_participants(member_id, guest_count)").order("feast_date", { ascending: false }).limit(24),
    supabase.from("members").select("id, full_name").eq("member_type", "boarder").eq("status", "active").order("display_order"),
    supabase.from("gallery_albums").select("id, title").order("created_at", { ascending: false }).limit(30),
  ]);
  const list = (feasts ?? []) as unknown as FeastRow[];
  const upcoming = list.filter((f) => f.feast_date >= today).reverse();
  const past = list.filter((f) => f.feast_date < today);
  const nameOf = new Map((members ?? []).map((m) => [m.id, m.full_name]));

  const feastCard = (f: FeastRow, soon: boolean) => {
    const people = f.feast_participants ?? [];
    const guests = people.reduce((s, p) => s + p.guest_count, 0);
    const mine = people.some((p) => p.member_id === viewer.memberId);
    return (
      <li key={f.id} className="overflow-hidden rounded-[1.5rem] border border-white bg-white shadow-[var(--shadow-soft)]">
        <div className={`tex ${soon ? "tex-blue" : "tex-indigo"} px-5 py-4`}>
          <p className="flex items-center justify-between text-sm text-white/85">
            <span className="flex items-center gap-1.5"><CalendarDays className="size-4" /> {dateBn(f.feast_date, true)}</span>
            {soon && <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold ring-1 ring-white/30">আসছে</span>}
          </p>
          <p className="display mt-2 text-2xl font-bold">{f.title}</p>
        </div>
        <div className="space-y-3 p-5 text-sm">
          {f.menu && <p className="whitespace-pre-line text-slate"><span className="font-semibold text-navy">মেনু: </span>{f.menu}</p>}
          <p className="flex flex-wrap gap-2">
            <Badge tone="ink"><Users className="mr-1 inline size-3" />{people.length} জন{guests ? ` + ${guests} অতিথি` : ""}</Badge>
            {f.budget != null && <Badge tone="muted"><Wallet className="mr-1 inline size-3" />বাজেট {taka(Number(f.budget))}</Badge>}
            <Badge tone="muted">{POLICY[f.cost_policy]}</Badge>
            {mine && <Badge tone="ok">আপনি আছেন</Badge>}
          </p>
          {people.length > 0 && <p className="text-xs text-muted">{people.map((p) => nameOf.get(p.member_id) ?? "").filter(Boolean).join(", ")}</p>}
          {f.album_id && <Link href={`/gallery/${f.album_id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline"><Images className="size-4" /> ছবি দেখুন</Link>}

          {canEdit && (
            <div className="space-y-2 border-t border-line pt-3">
              <details className="rounded-xl bg-canvas/70 p-3">
                <summary className="cursor-pointer font-medium text-ink-soft">কে কে অংশ নিচ্ছেন</summary>
                <ActionForm action={saveParticipants} keep className="mt-3 space-y-3">
                  <input type="hidden" name="feast_id" value={f.id} />
                  <ul className="grid gap-1.5 sm:grid-cols-2">
                    {(members ?? []).map((m) => {
                      const p = people.find((x) => x.member_id === m.id);
                      return (
                        <li key={m.id} className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5">
                          <input type="checkbox" name={`p-${m.id}`} defaultChecked={Boolean(p)} id={`p-${f.id}-${m.id}`} className="size-4 accent-navy" />
                          <label htmlFor={`p-${f.id}-${m.id}`} className="flex-1 text-sm">{m.full_name}</label>
                          <input type="number" name={`g-${m.id}`} min={0} max={20} defaultValue={p?.guest_count ?? 0} className="field h-8 w-14 px-2 text-xs" aria-label={`${m.full_name}-এর অতিথি`} title="অতিথি" />
                        </li>
                      );
                    })}
                  </ul>
                  <Submit className="btn-primary h-9 px-4">সংরক্ষণ করুন</Submit>
                </ActionForm>
              </details>
              <details className="rounded-xl bg-canvas/70 p-3">
                <summary className="cursor-pointer font-medium text-ink-soft">ফিস্টের তথ্য বদলান</summary>
                <FeastForm feast={f} albums={albums ?? []} />
              </details>
              <ActionButton run={deleteFeast.bind(null, f.id)} confirm={`"${f.title}" ফিস্টটি মুছবেন? অংশগ্রহণকারীর তালিকাও মুছে যাবে।`} confirmLabel="হ্যাঁ, মুছুন" className="btn-ghost h-8 px-2 text-xs text-danger">
                <Trash2 className="size-3.5" /> মুছুন
              </ActionButton>
            </div>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader title="ফিস্ট" subtitle="মাসিক ফিস্ট ও বিশেষ খাবার — মেনু, বাজেট, কে কে অংশ নিচ্ছেন" />

      <section>
        <h2 className="display mb-3 text-lg font-bold text-navy">আসছে</h2>
        {upcoming.length ? (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{upcoming.map((f) => feastCard(f, true))}</ul>
        ) : (
          <Card><Empty icon={PartyPopper} title="সামনে কোনো ফিস্ট ঠিক হয়নি">{canEdit ? "নিচের ফর্ম থেকে পরের ফিস্ট যোগ করুন।" : undefined}</Empty></Card>
        )}
      </section>

      {canEdit && (
        <Card title="নতুন ফিস্ট">
          <FeastForm albums={albums ?? []} />
        </Card>
      )}

      {past.length > 0 && (
        <section>
          <h2 className="display mb-3 text-lg font-bold text-navy">আগের ফিস্ট</h2>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{past.map((f) => feastCard(f, false))}</ul>
        </section>
      )}
    </div>
  );
}

function FeastForm({ feast, albums }: { feast?: FeastRow; albums: { id: string; title: string }[] }) {
  return (
    <ActionForm action={saveFeast} keep={Boolean(feast)} className="mt-3 grid gap-3 sm:grid-cols-2">
      {feast && <input type="hidden" name="id" value={feast.id} />}
      <Field label="নাম">
        <input name="title" required defaultValue={feast?.title} className="field" placeholder="যেমন: ডিসেম্বরের ফিস্ট" />
      </Field>
      <Field label="তারিখ">
        <input name="feast_date" type="date" required defaultValue={feast?.feast_date} className="field" />
      </Field>
      <div className="sm:col-span-2">
        <Field label="মেনু">
          <textarea name="menu" rows={2} defaultValue={feast?.menu ?? ""} className="field" placeholder="যেমন: পোলাও, খাসির মাংস, দই" />
        </Field>
      </div>
      <Field label="বাজেট (ঐচ্ছিক)">
        <input name="budget" type="number" min={0} step="any" defaultValue={feast?.budget ?? ""} className="field" />
      </Field>
      <Field label="খরচ কীভাবে">
        <select name="cost_policy" defaultValue={feast?.cost_policy ?? "meal_pool"} className="field">
          {Object.entries(POLICY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <div className="sm:col-span-2">
        <Field label="গ্যালারির অ্যালবাম (ঐচ্ছিক)">
          <select name="album_id" defaultValue={feast?.album_id ?? ""} className="field">
            <option value="">—</option>
            {albums.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
          </select>
        </Field>
      </div>
      <div className="sm:col-span-2"><Submit>{feast ? "সংরক্ষণ করুন" : <><Plus className="size-4" /> ফিস্ট যোগ করুন</>}</Submit></div>
    </ActionForm>
  );
}

export default function FeastsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <FeastsContent />
    </Suspense>
  );
}
