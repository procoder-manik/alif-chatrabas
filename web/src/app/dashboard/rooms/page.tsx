import { Suspense } from "react";
import type { Metadata } from "next";
import { BedDouble, DoorOpen, Plus, UserMinus, UserPlus, Users } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { ActionForm, Submit } from "@/components/forms";
import { Loading } from "@/components/loading";
import { Avatar, Badge, Card, Empty, Field, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { getViewer, isTop } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { dateBn, todayBD } from "@/lib/format";
import { publicUrl } from "@/lib/media";
import { assignRoom, leaveRoom, saveRoom, toggleRoom } from "./actions";

export const metadata: Metadata = { title: "রুম" };

async function RoomsContent() {
  const viewer = await getViewer();
  const canEdit = !viewer.demo && isTop(viewer);
  const supabase = await createClient();
  if (!supabase || viewer.demo) return <div className="space-y-6"><PageHeader title="রুম" /><Notice>ডেমো মোড — ডাটাবেস যুক্ত হলে দেখাবে।</Notice></div>;
  const today = todayBD();

  const [{ data: rooms }, { data: assigns }, { data: members }] = await Promise.all([
    supabase.from("rooms").select("id, room_no, capacity, notes, is_active").order("room_no"),
    supabase.from("room_assignments").select("id, member_id, room_id, from_date, to_date").lte("from_date", today).or(`to_date.is.null,to_date.gte.${today}`),
    supabase.from("members").select("id, full_name, photo_path").eq("member_type", "boarder").eq("status", "active").order("display_order"),
  ]);
  const byMember = new Map((members ?? []).map((m) => [m.id, m]));
  const housed = new Set((assigns ?? []).map((a) => a.member_id));
  const unhoused = (members ?? []).filter((m) => !housed.has(m.id));
  const activeRooms = (rooms ?? []).filter((r) => r.is_active);
  const capacity = activeRooms.reduce((s, r) => s + r.capacity, 0);

  return (
    <div className="space-y-6">
      <PageHeader title="রুম" subtitle="কোন রুমে কে থাকেন, কত সিট খালি" />
      <StatGrid>
        <Stat label="রুম" value={`${activeRooms.length}টি`} icon={DoorOpen} tone="strong" />
        <Stat label="মোট সিট" value={`${capacity}টি`} icon={BedDouble} />
        <Stat label="খালি সিট" value={`${Math.max(capacity - housed.size, 0)}টি`} icon={BedDouble} tone={capacity - housed.size > 0 ? "green" : "plain"} />
        <Stat label="রুম দেওয়া হয়নি" value={`${unhoused.length} জন`} icon={Users} tone={unhoused.length ? "due" : "plain"} />
      </StatGrid>

      {(rooms ?? []).length === 0 && <Notice>এখনো কোনো রুম যোগ করা হয়নি। নিচের ফর্ম থেকে রুম নম্বর ও সিট সংখ্যা দিয়ে শুরু করুন।</Notice>}

      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(rooms ?? []).map((r) => {
          const inRoom = (assigns ?? []).filter((a) => a.room_id === r.id);
          const free = r.capacity - inRoom.length;
          return (
            <li key={r.id} className={`overflow-hidden rounded-[1.5rem] border border-white bg-white shadow-[var(--shadow-soft)] ${r.is_active ? "" : "opacity-60"}`}>
              <div className={`tex ${free > 0 ? "tex-blue" : "tex-indigo"} flex items-center justify-between px-5 py-4`}>
                <p className="display text-2xl font-bold">রুম {r.room_no}</p>
                <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold ring-1 ring-white/30">{inRoom.length}/{r.capacity} · {free > 0 ? `${free}টি খালি` : "পূর্ণ"}</span>
              </div>
              <div className="space-y-3 p-5">
                {r.notes && <p className="text-xs text-muted">{r.notes}</p>}
                {inRoom.length ? (
                  <ul className="space-y-2">
                    {inRoom.map((a) => {
                      const m = byMember.get(a.member_id);
                      return (
                        <li key={a.id} className="flex items-center gap-3">
                          <Avatar name={m?.full_name ?? "?"} src={publicUrl("avatars", m?.photo_path, 320)} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-navy">{m?.full_name ?? "প্রাক্তন সদস্য"}</span>
                            <span className="block text-xs text-muted">{dateBn(a.from_date)} {a.from_date.slice(0, 4)} থেকে</span>
                          </span>
                          {canEdit && (
                            <ActionButton run={leaveRoom.bind(null, a.id)} confirm={`${m?.full_name ?? "এই সদস্য"}-কে রুম ${r.room_no} থেকে সরাবেন?`} confirmLabel="হ্যাঁ, সরান" title="রুম থেকে সরান">
                              <UserMinus className="size-4" />
                            </ActionButton>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-sm text-muted">এখন কেউ নেই</p>
                )}
                {canEdit && (
                  <details className="rounded-xl bg-canvas/70 p-3 text-sm">
                    <summary className="cursor-pointer font-medium text-ink-soft">রুমের তথ্য বদলান</summary>
                    <ActionForm action={saveRoom} keep className="mt-3 grid grid-cols-2 gap-2">
                      <input type="hidden" name="id" value={r.id} />
                      <input name="room_no" defaultValue={r.room_no} className="field h-9" aria-label="রুম নম্বর" />
                      <input name="capacity" type="number" min={1} max={20} defaultValue={r.capacity} className="field h-9" aria-label="সিট" />
                      <input name="notes" defaultValue={r.notes ?? ""} className="field col-span-2 h-9" placeholder="নোট (যেমন: বারান্দার পাশে)" aria-label="নোট" />
                      <Submit className="btn-outline h-9 px-3 text-xs">সংরক্ষণ</Submit>
                      <ActionButton run={toggleRoom.bind(null, r.id, !r.is_active)} className="btn-ghost h-9 text-xs">{r.is_active ? "রুম বন্ধ" : "রুম চালু"}</ActionButton>
                    </ActionForm>
                  </details>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {canEdit && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="রুম দিন" description="অন্য রুমে থাকলে আগের রুম নিজে থেকেই শেষ হবে">
            <ActionForm action={assignRoom} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="সদস্য">
                  <select name="member_id" required defaultValue={unhoused[0]?.id ?? ""} className="field">
                    <option value="" disabled>বেছে নিন</option>
                    {(members ?? []).map((m) => <option key={m.id} value={m.id}>{m.full_name}{housed.has(m.id) ? "" : " (রুম নেই)"}</option>)}
                  </select>
                </Field>
                <Field label="রুম">
                  <select name="room_id" required defaultValue="" className="field">
                    <option value="" disabled>বেছে নিন</option>
                    {activeRooms.map((r) => <option key={r.id} value={r.id}>রুম {r.room_no}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="যেদিন থেকে">
                <input name="from_date" type="date" defaultValue={today} className="field" />
              </Field>
              <Submit><UserPlus className="size-4" /> রুম দিন</Submit>
            </ActionForm>
            {unhoused.length > 0 && (
              <p className="mt-4 flex flex-wrap gap-1.5 text-xs">
                <span className="text-muted">রুম দেওয়া বাকি:</span>
                {unhoused.map((m) => <Badge key={m.id} tone="warn">{m.full_name}</Badge>)}
              </p>
            )}
          </Card>
          <Card title="নতুন রুম">
            <ActionForm action={saveRoom} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="রুম নম্বর">
                  <input name="room_no" required className="field" placeholder="যেমন: ১০১" />
                </Field>
                <Field label="সিট">
                  <input name="capacity" type="number" min={1} max={20} defaultValue={3} className="field" />
                </Field>
              </div>
              <Field label="নোট (ঐচ্ছিক)">
                <input name="notes" maxLength={200} className="field" />
              </Field>
              <Submit><Plus className="size-4" /> রুম যোগ করুন</Submit>
            </ActionForm>
          </Card>
        </div>
      )}
      {!canEdit && (rooms ?? []).length === 0 && <Card><Empty icon={DoorOpen} title="রুমের তথ্য এখনো দেওয়া হয়নি" /></Card>}
    </div>
  );
}

export default function RoomsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <RoomsContent />
    </Suspense>
  );
}
