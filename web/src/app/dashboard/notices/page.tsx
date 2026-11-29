import { Suspense } from "react";
import type { Metadata } from "next";
import { Megaphone } from "lucide-react";
import { ActionForm, Submit } from "@/components/forms";
import { Loading } from "@/components/loading";
import { Badge, Card, Empty, Field, PageHeader } from "@/components/ui";
import { getViewer, isManager } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { todayBD } from "@/lib/format";
import { addNotice } from "./actions";
import { NoticeActions } from "./notice-buttons";

export const metadata: Metadata = { title: "নোটিশ" };

const PRIORITY: Record<string, { label: string; tone: "muted" | "ink" | "warn" | "due" }> = {
  low: { label: "সাধারণ (কম)", tone: "muted" },
  normal: { label: "সাধারণ", tone: "ink" },
  high: { label: "গুরুত্বপূর্ণ", tone: "warn" },
  urgent: { label: "জরুরি", tone: "due" },
};

const fmt = (iso: string) => new Date(iso).toLocaleDateString("bn-BD-u-nu-latn", { timeZone: "Asia/Dhaka", day: "numeric", month: "long" });

async function NoticesContent() {
  const viewer = await getViewer();
  const supabase = await createClient();
  const now = new Date().toISOString();
  const notices = supabase
    ? ((await supabase
        .from("notices")
        .select("id, title_bn, body, priority, show_in_ticker, is_public, starts_at, expires_at, members!notices_published_by_fkey(full_name)")
        .order("starts_at", { ascending: false })
        .limit(60)).data ?? [])
    : [];
  const manager = isManager(viewer);
  const today = todayBD();

  return (
    <div className="space-y-6">
      <PageHeader title="নোটিশ" subtitle="হোমপেজের চলমান লাইনে ও সদস্যদের জন্য ঘোষণা" />

      {manager && (
        <Card title="নতুন নোটিশ">
          <ActionForm action={addNotice} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="শিরোনাম">
                <input name="title_bn" required minLength={3} className="field" placeholder="যেমন: ১৪ ডিসেম্বর মাসিক ফিস্ট" />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="বিস্তারিত (ঐচ্ছিক)">
                <textarea name="body" rows={3} className="field" />
              </Field>
            </div>
            <Field label="গুরুত্ব">
              <select name="priority" defaultValue="normal" className="field">
                {Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="শুরু">
                <input type="date" name="starts_on" defaultValue={today} className="field" />
              </Field>
              <Field label="শেষ (ঐচ্ছিক)">
                <input type="date" name="expires_on" min={today} className="field" />
              </Field>
            </div>
            <div className="flex flex-wrap gap-5 sm:col-span-2">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="show_in_ticker" defaultChecked className="size-4 accent-navy" /> হোমপেজের চলমান লাইনে দেখান</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_public" defaultChecked className="size-4 accent-navy" /> সবাই দেখতে পাবে (লগইন ছাড়াও)</label>
            </div>
            <div className="sm:col-span-2"><Submit><Megaphone className="size-4" /> প্রকাশ করুন</Submit></div>
          </ActionForm>
        </Card>
      )}

      <Card title="সব নোটিশ" flush>
        {notices.length ? (
          <ul className="divide-y divide-line">
            {notices.map((n) => {
              const active = n.starts_at <= now && (!n.expires_at || n.expires_at > now);
              const upcoming = n.starts_at > now;
              return (
                <li key={n.id} className={`flex flex-wrap items-start gap-3 px-5 py-4 ${active ? "" : "opacity-60"}`}>
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-navy/5 text-navy"><Megaphone className="size-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-navy">{n.title_bn}</p>
                    {n.body && <p className="mt-1 whitespace-pre-line text-sm text-slate">{n.body}</p>}
                    <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      <Badge tone={PRIORITY[n.priority].tone}>{PRIORITY[n.priority].label}</Badge>
                      {active ? <Badge tone="ok">চালু</Badge> : upcoming ? <Badge tone="ink">শিগগিরই</Badge> : <Badge tone="muted">মেয়াদ শেষ</Badge>}
                      {n.show_in_ticker && <Badge tone="muted">চলমান লাইনে</Badge>}
                      {!n.is_public && <Badge tone="muted">শুধু সদস্যরা</Badge>}
                      <span>{fmt(n.starts_at)}{n.expires_at && ` — ${fmt(n.expires_at)}`}</span>
                      <span>{(n.members as unknown as { full_name: string } | null)?.full_name ?? ""}</span>
                    </p>
                  </div>
                  {manager && <NoticeActions id={n.id} title={n.title_bn} active={active} />}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="p-5"><Empty icon={Megaphone} title="এখনো কোনো নোটিশ নেই">{manager ? "উপরের ফর্ম থেকে প্রথম নোটিশ দিন।" : undefined}</Empty></div>
        )}
      </Card>
    </div>
  );
}

export default function NoticesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <NoticesContent />
    </Suspense>
  );
}
