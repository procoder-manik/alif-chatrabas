import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Images } from "lucide-react";
import { Loading } from "@/components/loading";
import { Card, Empty, Notice, PageHeader } from "@/components/ui";
import { GALLERY_CATEGORIES, getAlbum } from "@/lib/data/gallery";
import { getViewer } from "@/lib/data/viewer";
import { dateBn } from "@/lib/format";
import { AlbumForm } from "../album-form";
import { DeleteAlbum, MediaGrid, Uploader } from "./album-manager";

export const metadata: Metadata = { title: "অ্যালবাম" };

async function AlbumAdmin({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, viewer] = await Promise.all([params, getViewer()]);
  const data = await getAlbum(id);
  if (!data) notFound();
  const { album, media } = data;
  const staff = viewer.roles.includes("admin") || viewer.roles.includes("monitor");

  return (
    <div className="space-y-6">
      <Link href="/dashboard/gallery" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-navy"><ArrowLeft className="size-4" /> সব অ্যালবাম</Link>
      <PageHeader title={album.title} subtitle={`${GALLERY_CATEGORIES[album.category]}${album.eventDate ? ` · ${dateBn(album.eventDate)}` : ""} · ${media.length}টি ছবি/ভিডিও${album.isPublic ? "" : " · লুকানো"}`}>
        {album.isPublic && <Link href={`/gallery/${album.id}`} className="btn-outline"><ExternalLink className="size-4" /> ওয়েবসাইটে দেখুন</Link>}
      </PageHeader>
      {!staff && <Notice>শুধু অ্যাডমিন ও মনিটর ছবি যোগ বা মুছতে পারেন।</Notice>}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          {staff && (
            <Card title="ছবি আপলোড">
              <Uploader albumId={album.id} demo={viewer.demo} />
            </Card>
          )}
          <Card title="ছবি ও ভিডিও" description="ক্যাপশন লিখে বাইরে ক্লিক করলেই সংরক্ষণ হয়">
            {media.length ? (
              <MediaGrid albumId={album.id} items={media} cover={album.cover} />
            ) : (
              <Empty icon={Images} title="এখনো কোনো ছবি নেই">উপরে থেকে ছবি আপলোড করুন।</Empty>
            )}
          </Card>
        </div>
        {staff && (
          <div className="space-y-6">
            <Card title="অ্যালবামের তথ্য">
              <AlbumForm album={album} />
            </Card>
            <DeleteAlbum albumId={album.id} title={album.title} count={media.length} />
          </div>
        )}
      </div>
    </div>
  );
}

export default function AlbumAdminPage(props: Parameters<typeof AlbumAdmin>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <AlbumAdmin {...props} />
    </Suspense>
  );
}
