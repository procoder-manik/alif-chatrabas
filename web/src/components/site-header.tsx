"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Home, Images, LayoutDashboard, Menu, Phone, ScrollText, Users, X, Zap } from "lucide-react";

const NAV = [
  { href: "/", bn: "হোম", icon: Home },
  { href: "/members", bn: "সদস্য", icon: Users },
  { href: "/bills", bn: "বিদ্যুৎ বিল", icon: Zap },
  { href: "/gallery", bn: "গ্যালারি", icon: Images },
  { href: "/rules", bn: "নিয়মাবলী", icon: ScrollText },
  { href: "/contact", bn: "যোগাযোগ", icon: Phone },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="আলিফ ছাত্রাবাস — হোম">
      <span className="flex size-10 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#2563eb,#22d3ee)] font-heading text-xl font-extrabold text-white shadow-[0_8px_18px_-8px_rgb(37_99_235/0.9)]">
        আ
      </span>
      <span className={`display text-xl font-extrabold ${light ? "text-white" : "text-ink"}`}>আলিফ ছাত্রাবাস</span>
    </Link>
  );
}

export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-white/60 bg-paper/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
        <Logo />
        <nav aria-label="প্রধান মেনু" className="hidden items-center gap-1 rounded-full border border-white bg-white/90 p-1.5 shadow-[var(--shadow-soft)] lg:flex">
          {NAV.map((n) => {
            const active = isActive(path, n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition ${
                  active ? "bg-[linear-gradient(135deg,#2563eb,#0ea5e9)] text-white shadow-[0_6px_14px_-6px_rgb(37_99_235/0.8)]" : "text-ink-soft hover:bg-brand-50 hover:text-brand-600"
                }`}
              >
                <n.icon className="size-4" aria-hidden /> {n.bn}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/dashboard" className="btn-primary hidden h-10 sm:inline-flex">
            <LayoutDashboard className="size-4" /> লগইন
          </Link>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="flex size-10 items-center justify-center rounded-full border border-line bg-white text-ink lg:hidden"
            aria-expanded={open}
            aria-label="মেনু"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav aria-label="মোবাইল মেনু" className="border-t border-line bg-white px-4 py-3 lg:hidden">
          <ul className="grid grid-cols-2 gap-2">
            {NAV.map((n) => {
              const active = isActive(path, n.href);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium ${active ? "bg-brand text-white" : "bg-canvas text-ink"}`}
                  >
                    <n.icon className="size-4" /> {n.bn}
                  </Link>
                </li>
              );
            })}
            <li className="col-span-2">
              <Link href="/dashboard" onClick={() => setOpen(false)} className="btn-primary w-full">
                <LayoutDashboard className="size-4" /> লগইন / ড্যাশবোর্ড
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative mt-24 overflow-hidden bg-navy-900 text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_80%_at_0%_0%,rgb(37_99_235/0.35),transparent_60%),radial-gradient(50%_70%_at_100%_100%,rgb(34_211_238/0.2),transparent_60%)]" />
      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/70">
            মির্জাপুর, দিনাজপুরের ছাত্রদের মেস। মিল, বাজার, টয়লেট পরিষ্কার, বিদ্যুৎ বিল আর মাস শেষের হিসাব — সব এক জায়গায়, সবার জন্য খোলা।
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">পাতা</p>
          <ul className="mt-3 grid grid-cols-2 gap-2 text-sm text-white/70">
            {NAV.map((n) => (
              <li key={n.href}><Link href={n.href} className="hover:text-white">{n.bn}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">সদস্যদের জন্য</p>
          <ul className="mt-3 space-y-2 text-sm text-white/70">
            <li><Link href="/login" className="hover:text-white">লগইন</Link></li>
            <li><Link href="/login?mode=signup" className="hover:text-white">নতুন অ্যাকাউন্ট</Link></li>
            <li><Link href="/contact" className="hover:text-white">সিটের জন্য আবেদন</Link></li>
          </ul>
        </div>
      </div>
      <p className="relative border-t border-white/10 py-5 text-center text-xs text-white/50">© আলিফ ছাত্রাবাস, মির্জাপুর, দিনাজপুর</p>
    </footer>
  );
}

export function DemoBanner() {
  return <div role="note" className="bg-highlight px-4 py-1.5 text-center text-sm text-text">ডেমো ডেটা দেখানো হচ্ছে — ডাটাবেস এখনো যুক্ত হয়নি।</div>;
}
