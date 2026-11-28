import { Suspense } from "react";
import type { Metadata } from "next";
import { CalendarPlus, Crown, History, MailCheck, MailWarning, UserCog } from "lucide-react";
import { ActionForm, Submit } from "@/components/forms";
import { Loading } from "@/components/loading";
import { Avatar, Badge, Card, Empty, Field, Notice, PageHeader } from "@/components/ui";
import { getViewer, isTop } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { dateBn, monthBn, todayBD } from "@/lib/format";
import { publicUrl } from "@/lib/media";
import { assignRole, changeMealManager, decideRoleRequest, openMonth } from "./actions";

export const metadata: Metadata = { title: "ম্যানেজার" };

const ROLES = [
  { key: "monitor", label: "মেস মনিটর", hint: "সদস্য, নিয়ম, গ্যালারি ও সার্বিক দেখাশোনা", tex: "tex-blue" },
  { key: "online_manager", label: "অনলাইন ম্যানেজার", hint: "অনলাইনে টাকা সংগ্রহ ও ক্যাশবুক", tex: "tex-indigo" },
  { key: "dev_manager", label: "ডেভেলপমেন্ট ম্যানেজার", hint: "উন্নয়ন ফান্ড, মেরামত ও কেনাকাটা", tex: "tex-green" },
] as const;
const ROLE_BN: Record<string, string> = { meal_manager: "মিল ম্যানেজার", monitor: "মেস মনিটর", online_manager: "অনলাইন ম্যানেজার", dev_manager: "ডেভেলপমেন্ট ম্যানেজার" };

function nextMonth(today: string) {
  const [y, m] = today.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

async function ManagersContent() {
  const viewer = await getViewer();
  const isAdmin = isTop(viewer);
  const supabase = await createClient();
  if (!supabase || viewer.demo) return <div className="space-y-6"><PageHeader title="ম্যানেজার" /><Notice>ডেমো মোড — ডাটাবেস যুক্ত হলে দেখাবে।</Notice></div>;
  const today = todayBD();
  const upcoming = nextMonth(today);
  const [uy, um] = upcoming.split("-").map(Number);

  const [{ data: members }, { data: periods }, { data: roles }, { data: history }, { data: suggestions }, { data: roleRequests }] = await Promise.all([
    supabase.from("members").select("id, full_name, photo_path").eq("status", "active").eq("member_type", "boarder").order("display_order"),
    supabase.from("billing_periods").select("id, year, month, status, meal_manager_id").order("year", { ascending: false }).order("month", { ascending: false }).limit(12),
    supabase.from("role_assignments").select("role, member_id, starts_on, ends_on").neq("role", "admin"),
    supabase.rpc("public_manager_history"),
    supabase.rpc("meal_manager_suggestions", { p_year: uy, p_month: um }),
    supabase.from("role_requests").select("id, role, note, created_at, member_id").eq("status", "pending").order("created_at"),
  ]);
  const email = isAdmin ? (await supabase.rpc("email_status")).data?.[0] : undefined;
  const people = members ?? [];
  const byId = new Map(people.map((m) => [m.id, m]));
  const nameOf = (id: string | null) => (id ? byId.get(id)?.full_name ?? "প্রাক্তন সদস্য" : null);
  const upcomingOpen = (periods ?? []).some((p) => p.year === uy && p.month === um);
  const current = (role: string) =>
    (roles ?? []).find((r) => r.role === role && r.starts_on <= today && (!r.ends_on || r.ends_on >= today));
  const planned = (role: string) => (roles ?? []).filter((r) => r.role === role && r.starts_on > today);

  const memberOptions = (
    <>
      <option value="">— কেউ না —</option>
      {people.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
    </>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="ম্যানেজার" subtitle="অ্যাডমিন → মেস মনিটর → অনলাইন ম্যানেজার → মিল ম্যানেজার — অ্যাডমিন ও মনিটর দায়িত্ব বদলাতে পারেন" />
      {!isAdmin && <Notice>শুধু অ্যাডমিন বা মেস মনিটর দায়িত্ব বদলাতে পারেন; আপনি দেখতে পারবেন।</Notice>}

      {(roleRequests?.length ?? 0) > 0 && (
        <Card title="দায়িত্বের অনুরোধ" description="সদস্যরা নিবন্ধন বা প্রোফাইল থেকে যে দায়িত্ব চেয়েছেন" flush>
          <ul className="divide-y divide-line">
            {roleRequests!.map((r) => {
              const who = byId.get(r.member_id);
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                  <Avatar name={who?.full_name ?? "?"} src={publicUrl("avatars", who?.photo_path)} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-navy">{who?.full_name ?? "সদস্য"} <span className="font-normal text-muted">চাইছেন</span> {ROLE_BN[r.role]}</p>
                    {r.note && <p className="text-sm text-slate">“{r.note}”</p>}
                  </div>
                  {isAdmin ? (
                    <ActionForm action={decideRoleRequest} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="request_id" value={r.id} />
                      <input type="date" name="starts_on" defaultValue={today} className="field h-9 w-40" aria-label="যেদিন থেকে" />
                      <button type="submit" name="decision" value="approve" className="btn-accent h-9 px-4">অনুমোদন</button>
                      <button type="submit" name="decision" value="reject" className="btn-ghost h-9 text-danger">বাতিল</button>
                    </ActionForm>
                  ) : (
                    <Badge tone="warn">অ্যাডমিনের অপেক্ষায়</Badge>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <section className="grid gap-4 md:grid-cols-3">
        {ROLES.map((r) => {
          const cur = current(r.key);
          const who = cur ? byId.get(cur.member_id) : undefined;
          const next = planned(r.key)[0];
          return (
            <div key={r.key} className={`tex ${r.tex} rounded-[var(--radius-card)] p-5`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-white/85">{r.label}</p>
                <Crown className="size-5 text-white/70" />
              </div>
              <div className="mt-4 flex items-center gap-3">
                <span className="rounded-full ring-2 ring-white/40"><Avatar name={who?.full_name ?? "?"} src={publicUrl("avatars", who?.photo_path)} size="lg" /></span>
                <div>
                  <p className="display text-xl font-bold">{who?.full_name ?? "এখন কেউ নেই"}</p>
                  {cur && <p className="text-xs text-white/80">{dateBn(cur.starts_on)} থেকে{cur.ends_on ? ` ${dateBn(cur.ends_on)} পর্যন্ত` : ""}</p>}
                </div>
              </div>
              <p className="mt-4 text-xs text-white/75">{next ? `${dateBn(next.starts_on)} থেকে: ${nameOf(next.member_id)}` : r.hint}</p>
            </div>
          );
        })}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <Card title="মিল ম্যানেজার — মাস অনুযায়ী" description="প্রতি মাসে একজন; মাস চলাকালীনও বদলানো যায়" flush>
          {periods?.length ? (
            <ul className="divide-y divide-line">
              {periods.map((p) => {
                const mm = p.meal_manager_id ? byId.get(p.meal_manager_id) : undefined;
                return (
                  <li key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                    <div className="w-32">
                      <p className="font-semibold text-navy">{monthBn(p.month)} {p.year}</p>
                      <Badge tone={p.status === "open" ? "ok" : "muted"}>{p.status === "open" ? "চলছে" : "বন্ধ"}</Badge>
                    </div>
                    {isAdmin ? (
                      <ActionForm action={changeMealManager} keep className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        <input type="hidden" name="period_id" value={p.id} />
                        <select name="member_id" defaultValue={p.meal_manager_id ?? ""} className="field h-9 min-w-40 flex-1" aria-label={`${monthBn(p.month)} মাসের মিল ম্যানেজার`}>
                          {memberOptions}
                        </select>
                        <Submit className="btn-primary h-9 px-4">বদলান</Submit>
                      </ActionForm>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Avatar name={mm?.full_name ?? "?"} src={publicUrl("avatars", mm?.photo_path)} size="sm" />
                        {nameOf(p.meal_manager_id) ?? <span className="text-muted">ঠিক হয়নি</span>}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="p-5"><Empty icon={UserCog} title="কোনো মাস খোলা হয়নি" /></div>
          )}
        </Card>

        {isAdmin && (
          <Card title="নতুন মাস খুলুন" description="মাস খুললেই মিল, বাজার ও জমার খাতা চালু হবে">
            {upcomingOpen ? (
              <p className="text-sm text-muted">{monthBn(um)} {uy} আগেই খোলা হয়েছে। মিল ম্যানেজার বদলাতে বাম পাশের তালিকা ব্যবহার করুন।</p>
            ) : (
              <ActionForm action={openMonth} className="space-y-4">
                <Field label="মাস">
                  <input type="month" name="month" defaultValue={upcoming} className="field" />
                </Field>
                <Field label="মিল ম্যানেজার">
                  <select name="member_id" defaultValue={suggestions?.[0]?.member_id ?? ""} className="field">{memberOptions}</select>
                </Field>
                {suggestions?.length ? (
                  <div className="rounded-xl bg-brand-50 p-3 text-xs text-slate">
                    <p className="mb-1.5 font-semibold text-brand-600">নিয়ম অনুযায়ী পরামর্শ</p>
                    <ul className="space-y-1">
                      {suggestions.slice(0, 4).map((s) => (
                        <li key={s.member_id}><b className="text-navy">{s.full_name}</b> — {s.reason_bn}{s.last_managed ? ` (শেষবার ${monthBn(Number(s.last_managed.slice(5, 7)))})` : ""}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <Submit><CalendarPlus className="size-4" /> মাস খুলুন</Submit>
              </ActionForm>
            )}
          </Card>
        )}
      </div>

      {isAdmin && (
        <Card title="অন্যান্য দায়িত্ব বদলান" description="নতুন জন যেদিন থেকে দায়িত্ব নেবেন — আগের জনের মেয়াদ তার আগের দিন শেষ হবে">
          <div className="grid gap-5 lg:grid-cols-3">
            {ROLES.map((r) => (
              <ActionForm key={r.key} action={assignRole} keep className="space-y-3 rounded-2xl border border-line bg-canvas/60 p-4">
                <p className="font-semibold text-navy">{r.label}</p>
                <input type="hidden" name="role" value={r.key} />
                <Field label="নতুন দায়িত্বে">
                  <select name="member_id" defaultValue={current(r.key)?.member_id ?? ""} className="field">{memberOptions}</select>
                </Field>
                <Field label="যেদিন থেকে">
                  <input type="date" name="starts_on" defaultValue={today} className="field" />
                </Field>
                <Field label="নোট (ঐচ্ছিক)">
                  <input name="note" maxLength={200} className="field" placeholder="যেমন: মিটিংয়ে সিদ্ধান্ত" />
                </Field>
                <Submit>সংরক্ষণ করুন</Submit>
              </ActionForm>
            ))}
          </div>
        </Card>
      )}

      {email && (
        <Card title="স্বয়ংক্রিয় ইমেইল" description="জরিমানা, মাস শেষের বকেয়া আর অ্যাকাউন্ট চালু হলে সদস্যরা ইমেইল পান">
          <div className="flex flex-wrap items-center gap-3">
            {email.configured ? <Badge tone="ok"><MailCheck className="mr-1 inline size-3.5" />চালু</Badge> : <Badge tone="warn"><MailWarning className="mr-1 inline size-3.5" />এখনো চালু হয়নি</Badge>}
            <span className="text-sm text-slate">পাঠানোর অপেক্ষায় {email.queued}টি · গত ৭ দিনে পাঠানো {email.sent_7d}টি</span>
          </div>
          {!email.configured && (
            <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm text-slate">
              <li>resend.com-এ বিনামূল্যে অ্যাকাউন্ট খুলে নিজের ডোমেইন যাচাই করুন এবং একটি API key তৈরি করুন।</li>
              <li>Supabase ড্যাশবোর্ড → Project Settings → Vault-এ তিনটি secret যোগ করুন: <code>resend_api_key</code>, <code>email_from</code> (যেমন: আলিফ ছাত্রাবাস &lt;no-reply@আপনার-ডোমেইন&gt;), আর <code>site_url</code> (ওয়েবসাইটের ঠিকানা)।</li>
              <li>এরপর প্রতি ১৫ মিনিটে জমে থাকা ইমেইল নিজে থেকেই চলে যাবে — তার আগের ইমেইলগুলোও অপেক্ষায় থাকে, হারায় না।</li>
            </ol>
          )}
        </Card>
      )}

      <Card title="দায়িত্বের ইতিহাস" flush>
        {history?.length ? (
          <div className="scroll-x">
            <table className="stack data-table min-w-[36rem]">
              <thead><tr><th>দায়িত্ব</th><th>সদস্য</th><th>শুরু</th><th>শেষ</th><th></th></tr></thead>
              <tbody>
                {history.map((h, i) => (
                  <tr key={`${h.role}-${h.starts_on}-${i}`}>
                    <th scope="row" className="text-left font-semibold text-navy">{ROLE_BN[h.role] ?? h.role}</th>
                    <td data-label="সদস্য"><span className="flex items-center gap-2"><Avatar name={h.full_name} src={publicUrl("avatars", h.photo_path)} size="sm" />{h.full_name}</span></td>
                    <td data-label="শুরু">{dateBn(h.starts_on)} {h.starts_on.slice(0, 4)}</td>
                    <td data-label="শেষ">{h.ends_on ? `${dateBn(h.ends_on)} ${h.ends_on.slice(0, 4)}` : "—"}</td>
                    <td data-label="অবস্থা">{h.is_current ? <Badge tone="ok">এখন</Badge> : h.starts_on > today ? <Badge tone="ink">আসছে</Badge> : <Badge tone="muted">আগের</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty icon={History} title="এখনো কোনো ইতিহাস নেই" /></div>
        )}
      </Card>
    </div>
  );
}

export default function ManagersPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ManagersContent />
    </Suspense>
  );
}
