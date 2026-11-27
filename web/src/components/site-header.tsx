import Link from "next/link";

const NAV = [
  { href: "/", bn: "হোম" },
  { href: "/members", bn: "সদস্য" },
  { href: "/rules", bn: "নিয়মাবলী" },
  { href: "/contact", bn: "যোগাযোগ" },
];

export function SiteHeader() {
  return (
    <header className="border-b border-rule bg-sheet/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="display text-2xl font-bold text-ink">
          আলিফ ছাত্রাবাস
        </Link>
        <nav aria-label="প্রধান মেনু" className="flex items-center gap-1 text-sm sm:gap-3">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="hidden rounded px-2 py-1 text-ink-soft hover:text-ink sm:inline">
              {n.bn}
            </Link>
          ))}
          <Link
            href="/login"
            className="rounded-full bg-ink px-4 py-1.5 font-medium text-white hover:bg-ink/90"
          >
            লগইন <span className="text-[0.72em] text-white/70">Login</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-rule">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted sm:flex-row sm:justify-between">
        <p>আলিফ ছাত্রাবাস, মির্জাপুর, দিনাজপুর</p>
        <nav aria-label="ফুটার" className="flex gap-4">
          <Link href="/members" className="hover:text-ink">সদস্য</Link>
          <Link href="/rules" className="hover:text-ink">নিয়মাবলী</Link>
          <Link href="/contact" className="hover:text-ink">যোগাযোগ</Link>
          <Link href="/login" className="hover:text-ink">লগইন</Link>
        </nav>
      </div>
    </footer>
  );
}

export function DemoBanner() {
  return (
    <div role="note" className="bg-highlight px-4 py-1.5 text-center text-sm text-text">
      ডেমো ডেটা দেখানো হচ্ছে — ডাটাবেস এখনো যুক্ত হয়নি।{" "}
     
    </div>
  );
}
