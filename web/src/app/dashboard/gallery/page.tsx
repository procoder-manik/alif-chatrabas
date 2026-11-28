import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { EyeOff, Images } from "lucide-react";
import { Loading } from "@/components/loading";
import { Badge, Card, Empty, Notice, PageHeader } from "@/components/ui";
import { GALLERY_CATEGORIES, getAllAlbums } from "@/lib/data/gallery";
import { getViewer } from "@/lib/data/viewer";
import { publicUrl } from "@/lib/media";
import { dateBn } from "@/lib/format";
import { AlbumForm } from "./album-form";

export const metadata: Metadata = { title: "গ্যালারি" };

async function GalleryAdmin() {
  const viewer = await getViewer();
  const albums = await getAllAlbums();
  return (
    <div className="space-y-6">
      <PageHeader title="গ্যালারি" subtitle="অনুষ্ঠানের অ্যালবাম তৈরি করুন, ছবি ও ভিডিও আপলোড করুন">
        <Link href="/gallery" className="btn-outline"><Images className="size-4" /> ওয়েবসাইটে দেখুন</Link>
      </PageHeader>
      {viewer.demo && <Notice>ডেমো মোড — এখানে কিছু সংরক্ষণ হবে না।</Notice>}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Card title="সব অ্যালবাম" flush>
          {albums.length ? (
            <ul className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
              {albums.map((a) => {
                const cover = publicUrl("gallery", a.cover, 900);
                return (
                  <li key={a.id}>
                    <Link href={`/dashboard/gallery/${a.id}`} className="group block overflow-hidden rounded-xl border border-line bg-surface transition hover:border-navy/30 hover:shadow-md">
                      <div className="relative aspect-[4/3] bg-canvas">
                        {cover ? (
                          // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL
                          <img src={cover} alt="" loading="lazy" className="size-full object-cover" />
                        ) : (
                          <span className="flex size-full items-center justify-center text-muted"><Images className="size-10" /></span>
                        )}
                        {!a.isPublic && <span className="absolute left-2 top-2"><Badge tone="muted"><EyeOff className="mr-1 inline size-3" />লুকানো</Badge></span>}
                      </div>
                      <div className="p-3">
                        <p className="font-semibold text-navy">{a.title}</p>
                        <p className="text-xs text-muted">{GALLERY_CATEGORIES[a.category]}{a.eventDate && ` · ${dateBn(a.eventDate)}`} · {a.count}টি</p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="p-5"><Empty icon={Images} title="এখনো কোনো অ্যালবাম নেই">পাশের ফর্ম থেকে প্রথম অ্যালবাম তৈরি করুন, তারপর ছবি আপলোড করুন।</Empty></div>
          )}
        </Card>
        <Card title="নতুন অ্যালবাম">
          <AlbumForm />
        </Card>
      </div>
    </div>
  );
}

export default function GalleryAdminPage() {
  return (
    <Suspense fallback={<Loading />}>
      <GalleryAdmin />
    </Suspense>
  );
}
