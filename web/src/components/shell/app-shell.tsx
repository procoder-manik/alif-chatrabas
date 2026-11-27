"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity, BadgeCheck, Banknote, Bell, BookOpenCheck, Building2, CalendarDays, ChevronDown, ChevronRight,
  ClipboardList, Coins, FileText, Gavel, Images, LayoutDashboard, LogOut, Megaphone, Menu, PartyPopper,
  PiggyBank, Receipt, ScrollText, Search, Settings, ShoppingBasket, Sparkles, UserRound, Users, UtensilsCrossed,
  Wallet, Wheat, X, Zap, type LucideIcon,
} from "lucide-react";
import type { NavGroup, NavIcon } from "@/lib/nav";
import { signOut } from "@/app/(public)/login/actions";

const ICONS: Record<NavIcon, LucideIcon> = {
  overview: LayoutDashboard, wallet: Wallet, meals: UtensilsCrossed, market: ShoppingBasket, grocery: ClipboardList,
  cleaning: Sparkles, rice: Wheat, deposits: Coins, statement: ScrollText, cashbook: Banknote, bills: Zap,
  expenses: Receipt, fines: Gavel, fund: PiggyBank, invoices: FileText, reports: BookOpenCheck, members: Users,
  managers: BadgeCheck, rooms: Building2, feasts: PartyPopper, gallery: Images, notices: Megaphone,
  rules: ScrollText, activity: Activity, settings: Settings,
};

export type ShellUser = { name: string; roleLabel: string; demo: boolean };
export type ShellNotification = { title: string; detail: string; href: string };

export function AppShell({
  nav,
  user,
  notifications,
  children,
}: {
  nav: NavGroup[];
  user: ShellUser;
  notifications: ShellNotification[];
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-dvh lg:pl-[17rem]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[17rem] lg:block">
        <Sidebar nav={nav} user={user} />
      </aside>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-navy-900/50 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-[17rem] lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "tween", duration: 0.22 }}
              aria-label="মেনু"
            >
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
                aria-label="মেনু বন্ধ করুন"
              >
                <X className="size-5" />
              </button>
              <Sidebar nav={nav} user={user} onNavigate={() => setOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <Topbar nav={nav} user={user} notifications={notifications} onMenu={() => setOpen(true)} />
      {user.demo && (
        <p className="border-b border-amber/30 bg-amber/10 px-4 py-2 text-center text-sm text-amber-800">
          ডেমো ডেটা দেখানো হচ্ছে — ডাটাবেস যুক্ত নেই, কিছু সংরক্ষণ হবে না।
        </p>
      )}
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}

function Sidebar({ nav, user, onNavigate }: { nav: NavGroup[]; user: ShellUser; onNavigate?: () => void }) {
  const pathname = usePathname();
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const isActive = (href: string) => (href === "/dashboard" ? pathname === href : pathname.startsWith(href));

  return (
    <div className="flex h-full flex-col bg-navy text-white">
      <Link href="/" className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
        <span className="flex size-9 items-center justify-center rounded-xl bg-emerald font-heading text-lg font-extrabold text-navy">আ</span>
        <span className="leading-tight">
          <span className="block font-bold">আলিফ ছাত্রাবাস</span>
          <span className="block text-xs text-white/55">মেস ম্যানেজমেন্ট</span>
        </span>
      </Link>

      <nav aria-label="ড্যাশবোর্ড মেনু" className="flex-1 space-y-4 overflow-y-auto px-3 py-4 [scrollbar-width:thin]">
        {nav.map((g) => {
          const isClosed = closed[g.label];
          return (
            <div key={g.label}>
              <button
                type="button"
                onClick={() => setClosed((c) => ({ ...c, [g.label]: !c[g.label] }))}
                className="flex w-full items-center justify-between rounded-md px-2 py-1 text-xs font-semibold text-white/45 hover:text-white/70"
                aria-expanded={!isClosed}
              >
                {g.label}
                <ChevronDown className={`size-3.5 transition-transform ${isClosed ? "-rotate-90" : ""}`} />
              </button>
              {!isClosed && (
                <ul className="mt-1 space-y-0.5">
                  {g.items.map((item) => {
                    const Icon = ICONS[item.icon];
                    const active = isActive(item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={onNavigate}
                          aria-current={active ? "page" : undefined}
                          className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                            active ? "bg-white/10 font-semibold text-white" : "text-white/70 hover:bg-white/5 hover:text-white"
                          }`}
                        >
                          {active && <span className="absolute inset-y-1.5 left-0 w-1 rounded-full bg-emerald" aria-hidden />}
                          <Icon className={`size-[1.05rem] ${active ? "text-emerald" : "text-white/50 group-hover:text-white/80"}`} aria-hidden />
                          <span className="flex-1">{item.label}</span>
                          {!item.built && <span className="rounded bg-white/10 px-1.5 py-0.5 text-[0.65rem] text-white/50">শীঘ্রই</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <span className="flex size-9 items-center justify-center rounded-full bg-white/10 font-bold">{user.name.slice(0, 1)}</span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-semibold">{user.name}</span>
            <span className="block truncate text-xs text-white/55">{user.roleLabel}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

function Topbar({
  nav,
  user,
  notifications,
  onMenu,
}: {
  nav: NavGroup[];
  user: ShellUser;
  notifications: ShellNotification[];
  onMenu: () => void;
}) {
  const pathname = usePathname();
  const search = useSearchParams();
  const router = useRouter();

  const crumb = breadcrumb(nav, pathname);
  const [thisMonth] = useState(() => new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 7));
  const monthValue = search.get("m") ?? thisMonth;

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button type="button" onClick={onMenu} className="btn-ghost -ml-2 px-2 lg:hidden" aria-label="মেনু খুলুন">
          <Menu className="size-5" />
        </button>

        <nav aria-label="অবস্থান" className="hidden min-w-0 items-center gap-1.5 text-sm sm:flex">
          <span className="text-muted">{crumb.group}</span>
          {crumb.label && (
            <>
              <ChevronRight className="size-3.5 text-muted" aria-hidden />
              <span className="truncate font-semibold text-navy">{crumb.label}</span>
            </>
          )}
        </nav>
        <span className="truncate font-semibold text-navy sm:hidden">{crumb.label}</span>

        <div className="ml-auto flex items-center gap-2">
          <ModuleSearch nav={nav} />
          <label className="hidden items-center gap-2 rounded-xl border border-line bg-surface px-2 md:flex">
            <CalendarDays className="size-4 text-muted" aria-hidden />
            <span className="sr-only">মাস বাছাই</span>
            <input
              type="month"
              value={monthValue}
              onChange={(e) => e.target.value && router.push(`${pathname}?m=${e.target.value}`)}
              className="h-9 bg-transparent text-sm text-navy outline-none"
            />
          </label>
          <Notifications items={notifications} />
          <ProfileMenu user={user} />
        </div>
      </div>
    </header>
  );
}

function breadcrumb(nav: NavGroup[], pathname: string) {
  for (const g of nav) {
    const item = [...g.items]
      .sort((a, b) => b.href.length - a.href.length)
      .find((i) => (i.href === "/dashboard" ? pathname === i.href : pathname.startsWith(i.href)));
    if (item) return { group: g.label, label: item.label };
  }
  return { group: "ড্যাশবোর্ড", label: "" };
}

function useOutside(ref: React.RefObject<HTMLElement | null>, onOut: () => void) {
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onOut();
    const k = (e: KeyboardEvent) => e.key === "Escape" && onOut();
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", k);
    };
  }, [ref, onOut]);
}

function ModuleSearch({ nav }: { nav: NavGroup[] }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, () => setOpen(false));
  const items = nav.flatMap((g) => g.items).filter((i) => q && (i.label.includes(q) || i.description.includes(q)));

  return (
    <div ref={ref} className="relative hidden sm:block">
      <label className="flex h-10 items-center gap-2 rounded-xl border border-line bg-canvas px-3 focus-within:border-navy/30 focus-within:bg-surface">
        <Search className="size-4 text-muted" aria-hidden />
        <span className="sr-only">খুঁজুন</span>
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="মডিউল খুঁজুন…"
          className="w-36 bg-transparent text-sm outline-none placeholder:text-muted lg:w-48"
        />
      </label>
      {open && q && (
        <ul className="absolute right-0 mt-2 w-72 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-xl">
          {items.length === 0 && <li className="px-4 py-3 text-sm text-muted">কিছু পাওয়া যায়নি</li>}
          {items.map((i) => (
            <li key={i.href}>
              <Link href={i.href} onClick={() => { setOpen(false); setQ(""); }} className="block px-4 py-2 hover:bg-canvas">
                <span className="block text-sm font-semibold text-navy">{i.label}</span>
                <span className="block text-xs text-muted">{i.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Notifications({ items }: { items: ShellNotification[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} className="btn-ghost relative px-2.5" aria-label={`বিজ্ঞপ্তি (${items.length})`} aria-expanded={open}>
        <Bell className="size-5" />
        {items.length > 0 && (
          <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-danger text-[0.6rem] font-bold text-white">
            {items.length}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
          <p className="border-b border-line px-4 py-3 text-sm font-semibold text-navy">বিজ্ঞপ্তি</p>
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted">নতুন কিছু নেই</p>
          ) : (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {items.map((n, i) => (
                <li key={i}>
                  <Link href={n.href} onClick={() => setOpen(false)} className="block px-4 py-3 hover:bg-canvas">
                    <span className="block text-sm font-medium text-navy">{n.title}</span>
                    <span className="block text-xs text-muted">{n.detail}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function ProfileMenu({ user }: { user: ShellUser }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-xl p-1 pr-2 hover:bg-canvas" aria-expanded={open} aria-label="প্রোফাইল মেনু">
        <span className="flex size-8 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">{user.name.slice(0, 1)}</span>
        <ChevronDown className="hidden size-4 text-muted sm:block" />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
          <div className="border-b border-line px-4 py-3">
            <p className="font-semibold text-navy">{user.name}</p>
            <p className="text-xs text-muted">{user.roleLabel}</p>
          </div>
          <Link href="/dashboard/me" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-canvas">
            <UserRound className="size-4 text-muted" /> আমার হিসাব
          </Link>
          <Link href="/" className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-canvas">
            <Building2 className="size-4 text-muted" /> ওয়েবসাইট দেখুন
          </Link>
          {!user.demo && (
            <form action={signOut} className="border-t border-line">
              <button className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-danger hover:bg-danger/5">
                <LogOut className="size-4" /> লগআউট
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
