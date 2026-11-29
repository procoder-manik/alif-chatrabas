import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Images } from "lucide-react";
import { GalleryView } from "@/components/gallery-view";
import { Loading } from "@/components/loading";
import { GALLERY_CATEGORIES, getPublicAlbum } from "@/lib/data/gallery";

export const metadata: Metadata = { title: "গ্যালারি" };

async function AlbumContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getPublicAlbum(id);
  if (!data) notFound();
  const { album, media } = data;

  return (
    <main className="mx-auto max-w-7xl px-4 py-12">
      <Link href="/gallery" className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" /> সব অ্যালবাম
      </Link>
      <p className="mt-6 text-sm font-semibold text-emerald-600">
        {GALLERY_CATEGORIES[album.category]}
        {album.eventDate && ` · ${new Date(`${album.eventDate}T00:00:00`).toLocaleDateString("bn-BD-u-nu-latn", { day: "numeric", month: "long", year: "numeric" })}`}
      </p>
      <h1 className="display mt-1 text-4xl font-extrabold text-ink sm:text-5xl">{album.title}</h1>
      {album.description && <p className="mt-3 max-w-2xl whitespace-pre-line text-lg text-ink-soft">{album.description}</p>}

      <div className="mt-8">
        {media.length ? (
          <GalleryView items={media} title={album.title} />
        ) : (
          <p className="flex items-center gap-2 text-muted"><Images className="size-5" /> এই অ্যালবামে এখনো ছবি যোগ হয়নি।</p>
        )}
      </div>
    </main>
  );
}

export default function AlbumPage(props: Parameters<typeof AlbumContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <AlbumContent {...props} />
    </Suspense>
  );
}
