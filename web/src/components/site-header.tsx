"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { Home, Images, LayoutDashboard, LogIn, Menu, Phone, Receipt, School, ScrollText, Users, X } from "lucide-react";

/** `members: true` = shown only after login (the page itself also checks). */
const NAV: { href: string; bn: string; icon: typeof Home; members?: boolean }[] = [
  { href: "/", bn: "হোম", icon: Home },
  { href: "/members", bn: "সদস্য", icon: Users },
  { href: "/accounts", bn: "খরচের হিসাব", icon: Receipt, members: true },
  { href: "/gallery", bn: "গ্যালারি", icon: Images },
  { href: "/rules", bn: "নিয়মাবলী", icon: ScrollText },
  { href: "/contact", bn: "যোগাযোগ", icon: Phone },
];

/** Bottom tab bar on phones (app feel): home, members, a raised contact button, gallery, "আরও". */
const TABS_LEFT = [
  { href: "/", bn: "হোম", icon: Home },
  { href: "/members", bn: "সদস্য", icon: Users },
];
const TABS_RIGHT = [{ href: "/gallery", bn: "গ্যালারি", icon: Images }];
const MORE: { href: string; bn: string; icon: typeof Home; members?: boolean }[] = [
  { href: "/accounts", bn: "খরচের হিসাব", icon: Receipt, members: true },
  { href: "/rules", bn: "নিয়মাবলী", icon: ScrollText },
  { href: "/login", bn: "লগইন", icon: LogIn },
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

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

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
        <Link href="/dashboard" className="btn-primary h-10 px-4" aria-label="লগইন">
          <LayoutDashboard className="size-4" /> <span className="hidden sm:inline">লগইন</span>
        </Link>
      </div>
    </header>
  );
}

export function MobileTabBar() {
  const path = usePathname();
  const signedIn = useSignedIn();
  const more = MORE.filter((m) => (m.members ? signedIn : !(signedIn && m.href === "/login")));
  const [sheet, setSheet] = useState(false);
  // Esc closes the "আরও" sheet; links close it on tap
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet]);
  const moreActive = more.some((m) => path.startsWith(m.href));
  const contactActive = path.startsWith("/contact");

  return (
    <>
      {sheet && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="আরও">
          <button type="button" aria-label="বন্ধ করুন" onClick={() => setSheet(false)} className="absolute inset-0 bg-navy-900/40 backdrop-blur-[2px]" />
          <div className="absolute inset-x-0 bottom-0 animate-[sheet-up_0.2s_ease-out] rounded-t-[1.75rem] bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3 shadow-2xl">
            <span className="mx-auto mb-4 block h-1.5 w-12 rounded-full bg-line" aria-hidden />
            <ul className="grid grid-cols-3 gap-3">
              {more.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} onClick={() => setSheet(false)} className="flex flex-col items-center gap-2 rounded-2xl bg-canvas px-2 py-4 text-sm font-medium text-ink">
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#2563eb,#22d3ee)] text-white"><n.icon className="size-5" /></span>
                    {n.bn}
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/dashboard" onClick={() => setSheet(false)} className="btn-primary mt-4 h-12 w-full text-base">
              <LayoutDashboard className="size-4" /> আমার ড্যাশবোর্ড
            </Link>
          </div>
        </div>
      )}
      <nav
        aria-label="নিচের মেনু"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-12px_rgb(15_27_61/0.18)] backdrop-blur-xl lg:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5 items-end">
          {TABS_LEFT.map((t) => (
            <li key={t.href}>
              <TabLink href={t.href} label={t.bn} icon={t.icon} active={isActive(path, t.href)} />
            </li>
          ))}
          <li className="flex justify-center">
            <Link
              href="/contact"
              aria-current={contactActive ? "page" : undefined}
              className="-mt-7 flex flex-col items-center gap-1 pb-2 text-[0.7rem] font-semibold"
            >
              <span className={`flex size-14 items-center justify-center rounded-full bg-[linear-gradient(135deg,#1d4ed8,#2563eb_45%,#22d3ee)] text-white shadow-[0_10px_22px_-8px_rgb(37_99_235/0.9)] ring-4 ring-white transition active:scale-95 ${contactActive ? "scale-105" : ""}`}>
                <Phone className="size-6" aria-hidden />
              </span>
              <span className={contactActive ? "text-brand-600" : "text-ink-soft"}>যোগাযোগ</span>
            </Link>
          </li>
          {TABS_RIGHT.map((t) => (
            <li key={t.href}>
              <TabLink href={t.href} label={t.bn} icon={t.icon} active={isActive(path, t.href)} />
            </li>
          ))}
          <li>
            <button type="button" onClick={() => setSheet(true)} className="group flex h-16 w-full flex-col items-center justify-center gap-1 text-[0.7rem] font-medium" aria-expanded={sheet}>
              <TabIcon icon={sheet ? X : Menu} active={sheet || moreActive} />
              <span className={sheet || moreActive ? "text-brand-600" : "text-muted"}>আরও</span>
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}

export function TabLink({ href, label, icon, active }: { href: string; label: string; icon: typeof Home; active: boolean }) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className="flex h-16 flex-col items-center justify-center gap-1 text-[0.7rem] font-medium">
      <TabIcon icon={icon} active={active} />
      <span className={active ? "font-semibold text-brand-600" : "text-muted"}>{label}</span>
    </Link>
  );
}

export function TabIcon({ icon: Icon, active }: { icon: typeof Home; active: boolean }) {
  return (
    <span
      className={`flex h-8 w-12 items-center justify-center rounded-full transition ${
        active ? "bg-[linear-gradient(135deg,#2563eb,#0ea5e9)] text-white shadow-[0_6px_14px_-6px_rgb(37_99_235/0.8)]" : "text-muted"
      }`}
    >
      <Icon className="size-[1.15rem]" aria-hidden />
    </span>
  );
}

export function SiteFooter({ logo }: { logo?: string | null }) {
  const signedIn = useSignedIn();
  return (
    <footer className="relative mt-24 overflow-hidden bg-navy-900 pb-20 text-white lg:pb-0">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_80%_at_0%_0%,rgb(37_99_235/0.35),transparent_60%),radial-gradient(50%_70%_at_100%_100%,rgb(34_211_238/0.2),transparent_60%)]" />
      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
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
          </ul>
        </div>
      </div>
      <div className="relative border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-white/55 sm:flex-row">
          <p>© আলিফ ছাত্রাবাস, মির্জাপুর, দিনাজপুর</p>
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
