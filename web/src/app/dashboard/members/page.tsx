import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Droplet, IdCard, Link2, UserCheck, Users } from "lucide-react";
import { Loading } from "@/components/loading";
import { Avatar, Badge, Card, Empty, Notice, PageHeader, Stat, StatGrid } from "@/components/ui";
import { canApproveMembers, getViewer, isManager, isTop } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { publicUrl } from "@/lib/media";
import { LinkDecision } from "./link-buttons";
import { AccountButtons } from "./account-buttons";
import { ContactsEditor, type ContactRow } from "./contacts-editor";
import { AddMemberButton, MemberRowActions, type MemberEdit } from "./member-manage";
import { dateBn, todayBD } from "@/lib/format";

const ROLE_ASK: Record<string, string> = { meal_manager: "মিল ম্যানেজার", monitor: "মেস মনিটর", online_manager: "অনলাইন ম্যানেজার", dev_manager: "ডেভেলপমেন্ট ম্যানেজার" };

export const metadata: Metadata = { title: "সদস্য" };

const TYPE_BN: Record<string, string> = { boarder: "বোর্ডার", cook: "রাঁধুনি", staff: "কর্মী" };
const fmt = (iso: string) => new Date(iso).toLocaleDateString("bn-BD-u-nu-latn", { timeZone: "Asia/Dhaka", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });

async function MembersContent() {
  const viewer = await getViewer();
  const admin = viewer.roles.includes("admin");
  const top = canApproveMembers(viewer);
  if (!isManager(viewer)) return <Notice>এই পাতা শুধু ম্যানেজারদের জন্য।</Notice>;
  const supabase = await createClient();
  if (!supabase || viewer.demo) return <div className="space-y-6"><PageHeader title="সদস্য" /><Notice>ডেমো মোড — ডাটাবেস যুক্ত হলে সদস্য তালিকা দেখাবে।</Notice></div>;

  const [{ data: members }, { data: requests }, priv, { data: contacts }] = await Promise.all([
    supabase
      .from("members")
      .select("id, full_name, member_type, status, photo_path, institution, education, phone, blood_group, home_address, user_id, display_order, email, joined_on, left_on, rent_amount, rice_lunch_pots, rice_night_pots")
      .order("joined_on", { ascending: false }),
    supabase
      .from("member_link_requests")
      .select("id, email, note, requested_role, created_at, members!member_link_requests_member_id_fkey(full_name)")
      .eq("status", "pending")
      .order("created_at"),
    admin ? supabase.from("member_private").select("member_id, nid_photo_path") : Promise.resolve({ data: [] as { member_id: string; nid_photo_path: string | null }[] }),
    supabase.from("mess_contacts").select("id, kind, name, title_bn, phone, show_phone, address, note, since").order("kind").order("sort_order"),
  ]);
  const accounts = isTop(viewer) ? ((await supabase.rpc("admin_list_accounts")).data ?? []) : [];
  const nidPaths = (priv.data ?? []).filter((p) => p.nid_photo_path);
  const signed = nidPaths.length ? (await supabase.storage.from("nid").createSignedUrls(nidPaths.map((p) => p.nid_photo_path!), 600)).data ?? [] : [];
  const nidBy = new Map(nidPaths.map((p, i) => [p.member_id, signed[i]?.signedUrl ?? null]));

  const list = members ?? [];
  const active = list.filter((m) => m.status === "active");
  const withLogin = active.filter((m) => m.user_id).length;
  const withPhoto = active.filter((m) => m.photo_path).length;
  const past = list.filter((m) => m.status !== "active").sort((a, b) => (b.left_on ?? "").localeCompare(a.left_on ?? ""));
  const manage = isTop(viewer);
  const today = todayBD();
  const edit = (m: (typeof list)[number]): MemberEdit => ({
    id: m.id, full_name: m.full_name, phone: m.phone, email: m.email, institution: m.institution, education: m.education,
    blood_group: m.blood_group, home_address: m.home_address, joined_on: m.joined_on, rent_amount: m.rent_amount == null ? null : Number(m.rent_amount),
    rice_lunch_pots: m.rice_lunch_pots == null ? null : Number(m.rice_lunch_pots), rice_night_pots: m.rice_night_pots == null ? null : Number(m.rice_night_pots),
  });
  const table = (rows: typeof list, isPast: boolean) => (
    <div className="scroll-x">
      <table className="stack data-table min-w-[48rem]">
        <thead>
          <tr>
            <th>সদস্য</th><th>পড়াশোনা</th><th>মোবাইল</th><th>রক্ত</th><th>{isPast ? "সময়কাল" : "বাড়ি"}</th><th>লগইন</th>{admin && <th>NID</th>}{manage && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id} className={isPast ? "opacity-70" : undefined}>
              <th scope="row" className="text-left">
                <span className="flex items-center gap-3">
                  <Avatar name={m.full_name} src={publicUrl("avatars", m.photo_path, 320)} size="sm" />
                  <span>
                    <span className="block font-semibold text-navy">{m.full_name}</span>
                    <span className="block text-xs font-normal text-muted">{TYPE_BN[m.member_type] ?? m.member_type} · যোগদান {dateBn(m.joined_on)}</span>
                  </span>
                </span>
              </th>
              <td data-label="পড়াশোনা" className="text-sm">{m.institution ?? <span className="text-muted">—</span>}{m.education && <span className="block text-xs text-muted">{m.education}</span>}</td>
              <td data-label="মোবাইল" className="tabular-nums">{m.phone ? <a href={`tel:${m.phone}`} className="hover:underline">{m.phone}</a> : <span className="text-muted">—</span>}</td>
              <td data-label="রক্ত">{m.blood_group ? <span className="inline-flex items-center gap-1 font-semibold text-danger"><Droplet className="size-3.5" />{m.blood_group}</span> : <span className="text-muted">—</span>}</td>
              {isPast ? (
                <td data-label="সময়কাল" className="text-sm">{dateBn(m.joined_on)} – {m.left_on ? dateBn(m.left_on) : "?"}</td>
              ) : (
                <td data-label="বাড়ি" className="text-sm">{m.home_address ?? <span className="text-muted">—</span>}</td>
              )}
              <td data-label="লগইন">{m.user_id ? <Badge tone="ok">যুক্ত</Badge> : <Badge tone="muted">যুক্ত নয়</Badge>}</td>
              {admin && (
                <td data-label="NID">
                  {nidBy.get(m.id) ? (
                    <a href={nidBy.get(m.id)!} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-navy hover:underline">
                      <IdCard className="size-4" /> দেখুন
                    </a>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
              )}
              {manage && <td className="text-right"><MemberRowActions m={edit(m)} past={isPast} today={today} /></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="সদস্য" subtitle="সদস্য তালিকা, লগইন যুক্ত করার অনুরোধ ও প্রোফাইলের অবস্থা">
        <Link href="/members" className="btn-outline"><Users className="size-4" /> ওয়েবসাইটের সদস্য পাতা</Link>
        {manage && <AddMemberButton today={today} />}
      </PageHeader>

      <StatGrid>
        <Stat label="সক্রিয় সদস্য" value={`${active.length} জন`} icon={Users} />
        <Stat label="লগইন যুক্ত" value={`${withLogin} / ${active.length}`} icon={Link2} hint="নিজের প্রোফাইল চালু আছে" />
        <Stat label="ছবি দিয়েছেন" value={`${withPhoto} জন`} icon={UserCheck} />
        <Stat label="অনুরোধ অপেক্ষায়" value={`${requests?.length ?? 0}টি`} icon={UserCheck} tone={requests?.length ? "due" : undefined} />
      </StatGrid>

      <Card title="লগইন যুক্ত করার অনুরোধ" description="নতুন অ্যাকাউন্ট খুলে কেউ নিজের নাম বেছে নিলে এখানে আসে" flush>
        {requests?.length ? (
          <ul className="divide-y divide-line">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-navy">{(r.members as unknown as { full_name: string } | null)?.full_name}</p>
                  <p className="text-sm text-muted">{r.email} · {fmt(r.created_at)}</p>
                  {r.requested_role && <p className="mt-1"><Badge tone="ink">দায়িত্ব চেয়েছেন: {ROLE_ASK[r.requested_role]}</Badge> <span className="text-xs text-muted">— অনুমোদনের পর ‘ম্যানেজার’ পাতায় আলাদা করে সিদ্ধান্ত দিন</span></p>}
                  {r.note && <p className="mt-1 text-sm text-slate">“{r.note}”</p>}
                </div>
                {top ? <LinkDecision id={r.id} /> : <Badge tone="warn">অ্যাডমিন, মনিটর বা মিল ম্যানেজারের অনুমোদন লাগবে</Badge>}
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-5"><Empty icon={UserCheck} title="কোনো অনুরোধ নেই">সদস্যরা ওয়েবসাইটে ‘অ্যাকাউন্ট খুলুন’ থেকে নিবন্ধন করে নিজের নাম বেছে নিলে এখানে দেখাবে।</Empty></div>
        )}
      </Card>

      {(admin || viewer.roles.includes("monitor")) && (
        <Card title="মেস মালিক ও খালা" description="সদস্য পাতায় ‘মেস মালিক ও খালা’ অংশে দেখাবে">
          <ContactsEditor rows={(contacts ?? []) as ContactRow[]} />
        </Card>
      )}

      <Card title={`বর্তমান সদস্য (${active.length})`} description={manage ? "নতুনরা উপরে। ‘মেস ছেড়েছেন’ দিলে পুরোনো হিসাব থাকে, সামনের দায়িত্ব খালি হয়।" : "নতুনরা উপরে"} flush>
        {table(active, false)}
      </Card>

      {past.length > 0 && (
        <details className="overflow-hidden rounded-2xl bg-white ring-1 ring-line">
          <summary className="cursor-pointer px-5 py-4 font-semibold text-navy">প্রাক্তন সদস্য ({past.length})</summary>
          {table(past, true)}
        </details>
      )}

      {isTop(viewer) && (
        <Card
          title={`লগইন অ্যাকাউন্ট (${accounts.length})`}
          description="যারা ওয়েবসাইটে অ্যাকাউন্ট খুলেছেন। পরীক্ষার বা ভুল অ্যাকাউন্ট মুছে দিন — মুছলে ডাটাবেস থেকেও চলে যায়, আর সদস্যের নাম আবার খালি হয়। দায়িত্ব (রোল) বদলাতে ‘ম্যানেজার’ পাতা।"
          flush
        >
          <div className="scroll-x">
            <table className="stack data-table min-w-[48rem]">
              <thead>
                <tr><th>ইমেইল</th><th>যেভাবে খোলা</th><th>যুক্ত সদস্য</th><th>শেষ লগইন</th><th className="text-right">কাজ</th></tr>
              </thead>
              <tbody>
                {accounts.map((a) => (
                  <tr key={a.user_id}>
                    <td data-label="ইমেইল" className="font-medium text-navy">{a.email ?? "—"} {a.is_me && <Badge tone="ink">আপনি</Badge>}</td>
                    <td data-label="যেভাবে খোলা">{a.provider === "google" ? "Google" : a.provider === "facebook" ? "Facebook" : "ইমেইল"}</td>
                    <td data-label="যুক্ত সদস্য">
                      {a.member_name ? (
                        <span className="font-semibold text-navy">{a.member_name}</span>
                      ) : a.pending_member ? (
                        <Badge tone="warn">অপেক্ষায়: {a.pending_member}</Badge>
                      ) : (
                        <span className="text-muted">কারও সঙ্গে যুক্ত নয়</span>
                      )}
                    </td>
                    <td data-label="শেষ লগইন" className="text-sm text-slate">{a.last_sign_in_at ? fmt(a.last_sign_in_at) : "—"}</td>
                    <td className="text-right">
                      {a.is_me ? <span className="text-xs text-muted">—</span> : <AccountButtons userId={a.user_id} email={a.email ?? ""} member={a.member_name} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

export default function MembersAdminPage() {
  return (
    <Suspense fallback={<Loading />}>
      <MembersContent />
    </Suspense>
  );
}
