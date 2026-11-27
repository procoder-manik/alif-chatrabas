import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Construction } from "lucide-react";
import { Loading } from "@/components/loading";
import { Card, PageHeader } from "@/components/ui";
import { findNavItem } from "@/lib/nav";

/** Modules on the menu that are not built yet: say plainly what they will do. */
async function PlannedModule({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  const item = findNavItem(`/dashboard/${module}`);
  if (!item || item.built) notFound();

  return (
    <div className="space-y-6">
      <PageHeader title={item.label} subtitle={item.description} />
      <Card>
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-amber/10 text-amber">
            <Construction className="size-7" aria-hidden />
          </span>
          <h2 className="display text-xl font-bold text-navy">এই মডিউল তৈরি হচ্ছে</h2>
          <p className="max-w-md text-sm text-muted">
            ডাটাবেসে এর জন্য টেবিল ও নিয়ম তৈরি আছে; পেজটি পরের ধাপে যুক্ত হবে। ততক্ষণ এখানে কোনো ভুয়া তথ্য দেখানো হবে না।
          </p>
          <Link href="/dashboard" className="btn-outline mt-2">সারসংক্ষেপে ফিরুন</Link>
        </div>
      </Card>
    </div>
  );
}

export default function PlannedModulePage(props: Parameters<typeof PlannedModule>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <PlannedModule {...props} />
    </Suspense>
  );
}
