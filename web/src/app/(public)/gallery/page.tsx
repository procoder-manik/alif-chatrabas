import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Images } from "lucide-react";
import { Loading } from "@/components/loading";
import { GALLERY_CATEGORIES, getPublicAlbums } from "@/lib/data/gallery";
import { publicUrl } from "@/lib/media";

export const metadata: Metadata = { title: "গ্যালারি" };

const dateLong = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("bn-BD-u-nu-latn", { day: "numeric", month: "long", year: "numeric" });

async function GalleryContent({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const [{ c }, albums] = await Promise.all([searchParams, getPublicAlbums()]);
  const cat = c && GALLERY_CATEGORIES[c] ? c : null;
  const used = Object.keys(GALLERY_CATEGORIES).filter((k) => albums.some((a) => a.category === k));
  const shown = cat ? albums.filter((a) => a.category === cat) : albums;

  return (
    <main className="mx-auto max-w-7xl px-4 py-12">
      <p className="text-sm font-semibold text-brand-600">স্মৃতি</p>
      <h1 className="display mt-1 text-4xl font-extrabold text-ink sm:text-5xl">গ্যালারি</h1>
      <p className="mt-3 text-lg text-muted">মেসের অনুষ্ঠান, ফিস্ট, জন্মদিন আর একসঙ্গে কাটানো মুহূর্তগুলো।</p>

      {used.length > 1 && (
        <nav aria-label="ধরন" className="mt-8 flex flex-wrap gap-2">
          <Chip href="/gallery" active={!cat}>সব</Chip>
          {used.map((k) => (
            <Chip key={k} href={`/gallery?c=${k}`} active={cat === k}>{GALLERY_CATEGORIES[k]}</Chip>
          ))}
        </nav>
      )}

      {shown.length ? (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((a) => {
            const cover = publicUrl("gallery", a.cover, 900);
            return (
              <li key={a.id}>
                <Link href={`/gallery/${a.id}`} className="group block overflow-hidden rounded-[1.5rem] border border-white bg-white shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:shadow-lg">
                  <div className="relative aspect-[4/3] overflow-hidden bg-canvas">
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL
                      <img src={cover} alt="" loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-[1.04]" />
                    ) : (
                      <span className="flex size-full items-center justify-center text-muted"><Images className="size-12" /></span>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-ink shadow-sm">{GALLERY_CATEGORIES[a.category]}</span>
                    <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs text-white">{a.count}টি ছবি</span>
                  </div>
                  <div className="p-4">
                    <p className="text-lg font-bold text-ink">{a.title}</p>
                    {a.eventDate && <p className="mt-0.5 text-sm text-muted">{dateLong(a.eventDate)}</p>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-10 flex flex-col items-center rounded-[1.75rem] border border-dashed border-line bg-white/70 px-6 py-16 text-center text-muted">
          <Images className="size-12" />
          <p className="mt-4 text-lg font-semibold text-ink">এখনো কোনো অ্যালবাম নেই</p>
          <p className="mt-1 text-sm">মেসের পরের অনুষ্ঠানের ছবি এখানে আসবে।</p>
        </div>
      )}
    </main>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full border px-4 py-1.5 text-sm font-medium transition ${active ? "border-transparent bg-[linear-gradient(135deg,#2563eb,#0ea5e9)] text-white shadow-[0_6px_14px_-6px_rgb(37_99_235/0.8)]" : "border-white bg-white text-ink-soft shadow-[var(--shadow-soft)] hover:text-brand-600"}`}
    >
      {children}
    </Link>
  );
}

export default function GalleryPage(props: Parameters<typeof GalleryContent>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <GalleryContent {...props} />
    </Suspense>
  );
}
