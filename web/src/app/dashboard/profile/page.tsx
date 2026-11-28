import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Eye, Lock, ShieldCheck } from "lucide-react";
import { ActionForm, Submit } from "@/components/forms";
import { Loading } from "@/components/loading";
import { Badge, Card, Field, Notice, PageHeader } from "@/components/ui";
import { getViewer, type Role } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { BLOOD_GROUPS, SOCIAL_KEYS, publicUrl, readSocials } from "@/lib/media";
import { ROLE_LABEL } from "@/lib/nav";
import { savePrivate, saveProfile } from "./actions";
import { NidUploader, PhotoUploader } from "./uploaders";
import { RoleRequest, type MyRoleRequest } from "./role-request";

export const metadata: Metadata = { title: "আমার প্রোফাইল" };

type ProfileRow = {
  full_name: string; phone: string | null; whatsapp: string | null; email: string | null; education: string | null;
  institution: string | null; bio: string | null; socials: unknown; blood_group: string | null; home_address: string | null;
  show_contact_public: boolean; photo_path: string | null; joined_on: string | null;
};
type PrivateRow = { nid_number: string | null; nid_photo_path: string | null; guardian_name: string | null; guardian_phone: string | null };

async function ProfileContent() {
  const viewer = await getViewer();
  const supabase = await createClient();
  let me: ProfileRow = {
    full_name: viewer.name, phone: null, whatsapp: null, email: null, education: null, institution: null, bio: null,
    socials: {}, blood_group: null, home_address: null, show_contact_public: false, photo_path: null, joined_on: null,
  };
  let priv: PrivateRow = { nid_number: null, nid_photo_path: null, guardian_name: null, guardian_phone: null };
  let nidUrl: string | null = null;
  let roleRequests: MyRoleRequest[] = [];
  if (supabase && !viewer.demo) {
    const [m, p, rr] = await Promise.all([
      supabase
        .from("members")
        .select("full_name, phone, whatsapp, email, education, institution, bio, socials, blood_group, home_address, show_contact_public, photo_path, joined_on")
        .eq("id", viewer.memberId)
        .single(),
      supabase.from("member_private").select("nid_number, nid_photo_path, guardian_name, guardian_phone").eq("member_id", viewer.memberId).maybeSingle(),
      supabase.from("role_requests").select("id, role, status, created_at").eq("member_id", viewer.memberId).eq("status", "pending"),
    ]);
    roleRequests = rr.data ?? [];
    if (m.data) me = m.data as ProfileRow;
    if (p.data) priv = p.data;
    if (priv.nid_photo_path) nidUrl = (await supabase.storage.from("nid").createSignedUrl(priv.nid_photo_path, 600)).data?.signedUrl ?? null;
  }
  const socials = readSocials(me.socials);
  const roles = viewer.roles.filter((r): r is Exclude<Role, "member"> => r !== "member");
  const filled = [me.photo_path, me.phone, me.institution, me.blood_group, me.home_address, priv.nid_photo_path].filter(Boolean).length;

  return (
    <div className="space-y-6">
      <PageHeader title="আমার প্রোফাইল" subtitle="ছবি, যোগাযোগ, পড়াশোনা ও সোশ্যাল লিংক — সদস্য পাতায় এগুলোই দেখাবে">
        <Link href="/members" className="btn-outline"><Eye className="size-4" /> সদস্য পাতায় দেখুন</Link>
      </PageHeader>
      {viewer.demo && <Notice>ডেমো মোড — এখানে কিছু সংরক্ষণ হবে না।</Notice>}

      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <div className="space-y-6">
          <Card title="প্রোফাইল ছবি">
            <PhotoUploader memberId={viewer.memberId} name={me.full_name} src={publicUrl("avatars", me.photo_path, 320)} demo={viewer.demo} />
            <div className="mt-5 border-t border-line pt-4 text-center">
              <p className="display text-lg font-bold text-navy">{me.full_name}</p>
              <p className="mt-1 flex flex-wrap justify-center gap-1.5">
                {roles.length ? roles.map((r) => <Badge key={r} tone="ink">{ROLE_LABEL[r]}</Badge>) : <Badge tone="muted">সাধারণ সদস্য</Badge>}
              </p>
              <div className="mt-4">
                <p className="text-xs text-muted">প্রোফাইল পূরণ {Math.round((filled / 6) * 100)}%</p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-canvas">
                  <div className="h-full rounded-full bg-emerald" style={{ width: `${(filled / 6) * 100}%` }} />
                </div>
              </div>
            </div>
          </Card>

          <Card title="দায়িত্ব" description="এই মাসে ম্যানেজার বা মনিটর হলে অনুরোধ পাঠান — অ্যাডমিন অনুমোদন দিলে চালু হবে">
            <RoleRequest pending={roleRequests} />
          </Card>

          <Card title="জাতীয় পরিচয়পত্র (NID)" description="শুধু আপনি ও অ্যাডমিন দেখতে পারবেন">
            <NidUploader memberId={viewer.memberId} url={nidUrl} isPdf={!!priv.nid_photo_path?.endsWith(".pdf")} demo={viewer.demo} />
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="ব্যক্তিগত তথ্য">
            <ActionForm action={saveProfile} keep className="grid gap-4 sm:grid-cols-2">
              <Field label="নাম" hint="নাম বদলাতে অ্যাডমিনকে বলুন">
                <input value={me.full_name} readOnly disabled className="field opacity-70" />
              </Field>
              <Field label="রক্তের গ্রুপ">
                <select name="blood_group" defaultValue={me.blood_group ?? ""} className="field">
                  <option value="">জানা নেই</option>
                  {BLOOD_GROUPS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </Field>
              <Field label="শিক্ষাপ্রতিষ্ঠান" hint="যেমন: হাজী মোহাম্মদ দানেশ বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়">
                <input name="institution" defaultValue={me.institution ?? ""} className="field" />
              </Field>
              <Field label="বিভাগ / শ্রেণি" hint="যেমন: সিএসই, ৩য় বর্ষ">
                <input name="education" defaultValue={me.education ?? ""} className="field" />
              </Field>
              <Field label="মোবাইল নম্বর">
                <input name="phone" type="tel" inputMode="tel" defaultValue={me.phone ?? ""} className="field" placeholder="০১৭XXXXXXXX" />
              </Field>
              <Field label="হোয়াটসঅ্যাপ নম্বর">
                <input name="whatsapp" type="tel" inputMode="tel" defaultValue={me.whatsapp ?? ""} className="field" placeholder="মোবাইলের মতো হলে আবার লিখুন" />
              </Field>
              <Field label="ইমেইল">
                <input name="email" type="email" defaultValue={me.email ?? ""} className="field" />
              </Field>
              <Field label="বাড়ি (জেলা / উপজেলা)" hint="যেমন: ঠাকুরগাঁও সদর">
                <input name="home_address" defaultValue={me.home_address ?? ""} className="field" />
              </Field>
              <div className="sm:col-span-2">
                <Field label="নিজের সম্পর্কে দু-এক লাইন">
                  <textarea name="bio" rows={2} maxLength={300} defaultValue={me.bio ?? ""} className="field" />
                </Field>
              </div>

              <fieldset className="grid gap-4 border-t border-line pt-4 sm:col-span-2 sm:grid-cols-2">
                <legend className="sr-only">সোশ্যাল মিডিয়া</legend>
                <p className="text-sm font-semibold text-navy sm:col-span-2">সোশ্যাল মিডিয়া</p>
                {SOCIAL_KEYS.map((s) => (
                  <Field key={s.key} label={s.label}>
                    <input name={s.key} type="url" defaultValue={socials[s.key] ?? ""} className="field" placeholder={s.placeholder} />
                  </Field>
                ))}
              </fieldset>

              <label className="flex items-start gap-3 rounded-xl border border-line bg-canvas p-4 text-sm sm:col-span-2">
                <input type="checkbox" name="show_contact_public" defaultChecked={me.show_contact_public} className="mt-0.5 size-4 accent-navy" />
                <span>
                  <span className="font-semibold text-navy">মোবাইল, ঠিকানা ও রক্তের গ্রুপ সবার জন্য দেখান</span>
                  <span className="mt-0.5 block text-muted">
                    বন্ধ থাকলে এগুলো শুধু লগইন করা মেস সদস্যরা দেখবেন। ছবি, নাম, শিক্ষাপ্রতিষ্ঠান ও সোশ্যাল লিংক সবসময় সবাই দেখবে।
                  </span>
                </span>
              </label>
              <div className="sm:col-span-2"><Submit>সংরক্ষণ করুন</Submit></div>
            </ActionForm>
          </Card>

          <Card title="গোপন তথ্য" description="কারও কাছে দেখানো হয় না — শুধু আপনি ও অ্যাডমিন">
            <ActionForm action={savePrivate} keep className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label="NID নম্বর">
                  <input name="nid_number" inputMode="numeric" defaultValue={priv.nid_number ?? ""} className="field" />
                </Field>
              </div>
              <Field label="অভিভাবকের নাম">
                <input name="guardian_name" defaultValue={priv.guardian_name ?? ""} className="field" />
              </Field>
              <Field label="অভিভাবকের মোবাইল" hint="জরুরি প্রয়োজনে যোগাযোগের জন্য">
                <input name="guardian_phone" type="tel" inputMode="tel" defaultValue={priv.guardian_phone ?? ""} className="field" />
              </Field>
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <Submit><Lock className="size-4" /> সংরক্ষণ করুন</Submit>
                <span className="flex items-center gap-1.5 text-xs text-muted"><ShieldCheck className="size-4 text-emerald-600" /> সুরক্ষিতভাবে রাখা হয়</span>
              </div>
            </ActionForm>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<Loading />}>
      <ProfileContent />
    </Suspense>
  );
}
