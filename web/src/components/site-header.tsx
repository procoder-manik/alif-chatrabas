"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { Home, Images, LayoutDashboard, LogIn, MapPin, Phone, Receipt, School, ScrollText, Users } from "lucide-react";
import { BrandIcon, WHATSAPP_PATH } from "@/components/social-icons";
import { whatsappLink } from "@/lib/media";

/** `members: true` = shown only after login (the page itself also checks). */
const NAV: { href: string; bn: string; icon: typeof Home; members?: boolean }[] = [
  { href: "/", bn: "হোম", icon: Home },
  { href: "/members", bn: "সদস্য", icon: Users },
  { href: "/accounts", bn: "খরচের হিসাব", icon: Receipt, members: true },
  { href: "/gallery", bn: "গ্যালারি", icon: Images },
  { href: "/rules", bn: "নিয়মাবলী", icon: ScrollText },
  { href: "/contact", bn: "যোগাযোগ", icon: Phone },
];

/** Bottom tab bar on phones (app feel): home, members, contact, gallery, login/dashboard. */
const TABS = [
  { href: "/", bn: "হোম", icon: Home },
  { href: "/members", bn: "সদস্য", icon: Users },
  { href: "/contact", bn: "যোগাযোগ", icon: Phone },
  { href: "/gallery", bn: "গ্যালারি", icon: Images },
];

/** True once the browser has a login session (pages stay cached for everyone; only the menu adapts). */
function useSignedIn() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setSignedIn(Boolean(session)));
    return () => data.subscription.unsubscribe();
  }, []);
  return signedIn;
}

/** True on that page or below it — "/dashboard/me" must not match "/dashboard/meals". */
export const onPath = (path: string, href: string) => path === href || path.startsWith(`${href}/`);
const isActive = (path: string, href: string) => (href === "/" ? path === "/" : onPath(path, href));

/** Uploaded logo (dashboard → ওয়েবসাইট ও যোগাযোগ) or a gradient icon; the name with a gradient accent. */
export function LogoMark({ src, className = "size-10 rounded-2xl" }: { src?: string | null; className?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL, small square
    <img src={src} alt="" className={`${className} shrink-0 object-cover shadow-[0_8px_18px_-8px_rgb(37_99_235/0.9)]`} />
  ) : (
    <span className={`${className} relative flex shrink-0 items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#1d4ed8,#2563eb_45%,#22d3ee)] text-white shadow-[0_8px_18px_-8px_rgb(37_99_235/0.9)]`}>
      <span aria-hidden className="absolute -right-2 -top-2 size-6 rounded-full bg-white/25" />
      <School className="relative size-[55%]" strokeWidth={2.2} />
    </span>
  );
}

export function Logo({ light = false, src }: { light?: boolean; src?: string | null }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="আলিফ ছাত্রাবাস — হোম">
      <LogoMark src={src} />
      <span className="leading-none">
        <span className={`display block text-xl font-extrabold ${light ? "text-white" : "text-ink"}`}>
          আলিফ <span className={light ? "text-cyan-300" : "bg-[linear-gradient(120deg,#2563eb,#06b6d4)] bg-clip-text text-transparent"}>ছাত্রাবাস</span>
        </span>
        <span className={`mt-1 block text-[0.68rem] font-medium tracking-wide ${light ? "text-white/60" : "text-muted"}`}>মির্জাপুর · দিনাজপুর</span>
      </span>
    </Link>
  );
}

export function SiteHeader({ logo }: { logo?: string | null }) {
  const path = usePathname();
  const signedIn = useSignedIn();
  return (
    <header className="sticky top-0 z-40 border-b border-white/60 bg-paper/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
        <Logo src={logo} />
        <nav aria-label="প্রধান মেনু" className="hidden items-center gap-1 rounded-full border border-white bg-white/90 p-1.5 shadow-[var(--shadow-soft)] lg:flex">
          {NAV.filter((n) => signedIn || !n.members).map((n) => {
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
        {signedIn ? (
          <Link href="/dashboard" className="btn-primary h-10 px-4" aria-label="ড্যাশবোর্ড">
            <LayoutDashboard className="size-4" /> <span className="hidden sm:inline">ড্যাশবোর্ড</span>
          </Link>
        ) : (
          <Link href="/login" className="btn-primary h-10 px-4" aria-label="লগইন বা নিবন্ধন">
            <LogIn className="size-4" /> <span className="hidden sm:inline">লগইন / নিবন্ধন</span>
          </Link>
        )}
      </div>
    </header>
  );
}

export function MobileTabBar() {
  const path = usePathname();
  const signedIn = useSignedIn();
  // Signed-in members get the expense ledger where visitors see the gallery.
  const tabs = signedIn ? TABS.map((t) => (t.href === "/gallery" ? { href: "/accounts", bn: "খরচ", icon: Receipt } : t)) : TABS;
  const items: BarItem[] = [
    ...tabs.map((t) => ({ key: t.href, href: t.href, label: t.bn, icon: t.icon, active: isActive(path, t.href) })),
    signedIn
      ? { key: "dash", href: "/dashboard", label: "ড্যাশবোর্ড", icon: LayoutDashboard, active: false }
      : { key: "login", href: "/login", label: "লগইন", icon: LogIn, active: path.startsWith("/login") },
  ];
  return <BottomBar items={items} />;
}

export type BarItem = {
  key: string;
  label: string;
  icon: typeof Home;
  active: boolean;
  href?: string;
  onClick?: () => void;
  expanded?: boolean;
};

/**
 * Phone bottom bar. The bar swells up in a half-circle under the active tab; its icon rises into
 * a blue circle there, and both glide to the next tab when you switch.
 */
export function BottomBar({ items, label = "নিচের মেনু" }: { items: BarItem[]; label?: string }) {
  // Move to the tapped tab at once, without waiting for the next page to arrive.
  const path = usePathname();
  const [tapped, setTapped] = useState<string | null>(null);
  const [seenPath, setSeenPath] = useState(path);
  if (seenPath !== path) {
    setSeenPath(path);
    setTapped(null);
  }
  const isOn = (i: BarItem) => (tapped && !items.some((x) => x.onClick && x.active) ? i.key === tapped : i.active);
  const idx = items.findIndex(isOn);
  return (
    <nav aria-label={label} className="fixed inset-x-0 bottom-0 z-30 [filter:drop-shadow(0_-4px_12px_rgb(15_27_61/0.10))] lg:hidden">
      <div aria-hidden className="absolute inset-0 bg-white" />
      <ul className="relative mx-auto grid max-w-md pb-[env(safe-area-inset-bottom)]" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        <li
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 h-16 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.34,1.36,0.64,1)]"
          style={{ width: `${100 / items.length}%`, transform: `translateX(${Math.max(idx, 0) * 100}%)`, opacity: idx < 0 ? 0 : 1 }}
        >
          <span className="absolute left-1/2 top-[-22px] size-[66px] -translate-x-1/2 rounded-full bg-white" />
          <span className="absolute left-1/2 top-[-15px] size-[50px] -translate-x-1/2 rounded-full bg-[linear-gradient(135deg,#1d4ed8,#2563eb_50%,#22d3ee)]" />
        </li>
        {items.map((t) => {
          const on = isOn(t);
          const inner = (
            <>
              <span
                className={`flex size-6 items-center justify-center transition-[transform,color] duration-500 ease-[cubic-bezier(0.34,1.36,0.64,1)] ${
                  on ? "-translate-y-[13px] text-white" : "text-muted"
                }`}
              >
                <t.icon className="size-[1.2rem]" aria-hidden />
              </span>
              <span className={`transition-colors ${on ? "font-semibold text-brand-600" : "text-muted"}`}>{t.label}</span>
            </>
          );
          const cls = "tap relative z-10 flex h-16 w-full flex-col items-center justify-center gap-1 text-[0.7rem] font-medium";
          return (
            <li key={t.key}>
              {t.href ? (
                <Link href={t.href} aria-current={t.active ? "page" : undefined} onClick={() => setTapped(t.key)} className={cls}>{inner}</Link>
              ) : (
                <button type="button" onClick={t.onClick} aria-expanded={t.expanded} className={cls}>{inner}</button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export type FooterContact = {
  address: string | null;
  mapUrl: string;
  numbers: { label: string; number: string; whatsapp?: boolean }[];
};

const digits = (s: string) => s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[\s-]/g, "");

export function SiteFooter({ logo, contact }: { logo?: string | null; contact?: FooterContact }) {
  const signedIn = useSignedIn();
  const phones = (contact?.numbers ?? []).slice(0, 2);
  const whatsapp = contact?.numbers.find((n) => n.whatsapp);
  return (
    <footer className="relative mt-24 overflow-hidden bg-navy-900 pb-20 text-white lg:pb-0">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_80%_at_0%_0%,rgb(37_99_235/0.35),transparent_60%),radial-gradient(50%_70%_at_100%_100%,rgb(34_211_238/0.2),transparent_60%)]" />
      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.9fr_0.9fr_1.2fr]">
        <div>
          <Logo light src={logo} />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/70">
            মির্জাপুর, দিনাজপুরের ছাত্রদের মেস। মিল, বাজার, টয়লেট পরিষ্কার, বিদ্যুৎ বিল আর মাস শেষের হিসাব — সব এক জায়গায়, সবার জন্য খোলা।
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">পাতা</p>
          <ul className="mt-3 grid grid-cols-2 gap-2 text-sm text-white/70">
            {NAV.filter((n) => signedIn || !n.members).map((n) => (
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
            <li><Link href="/electricity" className="hover:text-white">বিদ্যুৎ বিল (প্রিপেইড মিটার)</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">যোগাযোগ</p>
          <ul className="mt-3 space-y-3 text-sm text-white/75">
            <li>
              <a href={contact?.mapUrl ?? "/contact"} target={contact?.mapUrl ? "_blank" : undefined} rel="noopener noreferrer" className="flex items-start gap-2.5 hover:text-white">
                <MapPin className="mt-0.5 size-4 shrink-0 text-cyan-300" />
                <span>আলিফ ছাত্রাবাস, {contact?.address ?? "মির্জাপুর, দিনাজপুর"}<span className="block text-xs text-cyan-200/80 underline underline-offset-2">ম্যাপে দেখুন</span></span>
              </a>
            </li>
            {phones.map((n) => (
              <li key={n.number}>
                <a href={`tel:${digits(n.number)}`} className="flex items-center gap-2.5 hover:text-white">
                  <Phone className="size-4 shrink-0 text-cyan-300" />
                  <span><span className="tabular-nums">{n.number}</span> <span className="text-xs text-white/50">· {n.label}</span></span>
                </a>
              </li>
            ))}
            {whatsapp && (
              <li>
                <a href={whatsappLink(digits(whatsapp.number))} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-[#25d366] px-4 py-2 font-semibold text-white hover:brightness-95">
                  <BrandIcon d={WHATSAPP_PATH} /> হোয়াটসঅ্যাপে লিখুন
                </a>
              </li>
            )}
            {!phones.length && (
              <li><Link href="/contact" className="flex items-center gap-2.5 hover:text-white"><Phone className="size-4 text-cyan-300" /> যোগাযোগ পাতায় যান</Link></li>
            )}
          </ul>
        </div>
      </div>
      <div className="relative border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-white/55 sm:flex-row">
          <p>
            © আলিফ ছাত্রাবাস, মির্জাপুর, দিনাজপুর ·{" "}
            <Link href="/privacy" className="underline decoration-white/30 underline-offset-4 hover:text-white">গোপনীয়তা নীতি</Link>
          </p>
          <p>
            তৈরি করেছেন{" "}
            <a href="https://manikhossain.in/" target="_blank" rel="noopener" className="font-semibold text-white underline decoration-cyan-300/60 underline-offset-4 hover:text-cyan-200">
              Manik Hossain
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}

export function DemoBanner() {
  return <div role="note" className="bg-highlight px-4 py-1.5 text-center text-sm text-text">ডেমো ডেটা দেখানো হচ্ছে — ডাটাবেস এখনো যুক্ত হয়নি।</div>;
}
