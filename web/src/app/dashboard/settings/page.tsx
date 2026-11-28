import { Suspense } from "react";
import type { Metadata } from "next";
import { Loading } from "@/components/loading";
import { Card, Notice, PageHeader } from "@/components/ui";
import { getViewer, isTop } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { publicUrl } from "@/lib/media";
import type { ContactNumber } from "@/lib/data/public";
import { LoaderNamesToggle, LogoUploader, SiteInfoForm } from "./site-forms";

export const metadata: Metadata = { title: "ওয়েবসাইট ও যোগাযোগ" };

async function SettingsContent() {
  const viewer = await getViewer();
  const header = <PageHeader title="ওয়েবসাইট ও যোগাযোগ" subtitle="এখানে বদলালে ওয়েবসাইটের হেডার, ফুটার আর যোগাযোগ পাতা নিজে থেকেই বদলে যায়" />;
  if (!isTop(viewer)) return <div className="space-y-6">{header}<Notice>শুধু অ্যাডমিন বা মেস মনিটর বদলাতে পারেন।</Notice></div>;
  const supabase = await createClient();
  if (!supabase || viewer.demo) return <div className="space-y-6">{header}<Notice>ডেমো মোড — ডাটাবেস যুক্ত হলে দেখাবে।</Notice></div>;
  const { data: s } = await supabase.from("mess_settings").select("address_bn, location_text, map_url, logo_path, contact_numbers, show_allah_names").eq("id", 1).single();

  return (
    <div className="space-y-6">
      {header}
      <Card title="লোগো" description="হেডার, ফুটার ও ড্যাশবোর্ডে দেখাবে">
        <LogoUploader url={publicUrl("gallery", s?.logo_path)} />
      </Card>
      <Card title="ঠিকানা, ম্যাপ ও নম্বর" description="যোগাযোগ পাতায় দেখাবে">
        <SiteInfoForm
          address={s?.address_bn ?? ""}
          location={s?.location_text ?? ""}
          mapUrl={s?.map_url ?? ""}
          numbers={Array.isArray(s?.contact_numbers) ? (s.contact_numbers as ContactNumber[]) : []}
        />
      </Card>
      <Card title="লোডিং পাতা" description="পাতা খোলার সময় যা দেখাবে">
        <LoaderNamesToggle on={s?.show_allah_names ?? true} />
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <SettingsContent />
    </Suspense>
  );
}
