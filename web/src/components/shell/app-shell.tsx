"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, use, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity, BadgeCheck, Banknote, Bell, BookOpenCheck, Building2, CalendarDays, ChevronDown, ChevronRight,
  ClipboardList, Coins, FileText, KeyRound, Gavel, Images, LayoutDashboard, LogOut, Megaphone, Menu, PanelLeftClose, PanelLeftOpen, PartyPopper,
  PiggyBank, Receipt, ScrollText, Search, Settings, ShoppingBasket, Sparkles, UserRound, Users, UtensilsCrossed,
  Wallet, Wheat, X, Zap, type LucideIcon,
} from "lucide-react";
import type { NavGroup, NavIcon } from "@/lib/nav";
import { signOut } from "@/app/(public)/login/actions";
import { Submit } from "@/components/forms";
import { BottomBar, LogoMark, onPath } from "@/components/site-header";

const ICONS: Record<NavIcon, LucideIcon> = {
  overview: LayoutDashboard, profile: UserRound, wallet: Wallet, meals: UtensilsCrossed, market: ShoppingBasket, grocery: ClipboardList,
  cleaning: Sparkles, rice: Wheat, deposits: Coins, statement: ScrollText, cashbook: Banknote, bills: Zap,
  expenses: Receipt, fines: Gavel, fund: PiggyBank, invoices: FileText, reports: BookOpenCheck, members: Users,
  managers: BadgeCheck, rooms: Building2, rent: KeyRound, feasts: PartyPopper, gallery: Images, notices: Megaphone,
  rules: ScrollText, activity: Activity, settings: Settings,
};

export type ShellUser = { name: string; roleLabel: string; demo: boolean; photo?: string | null; logo?: string | null };
export type ShellNotification = { title: string; detail: string; href: string };

export function AppShell({
  nav,
  user,
  notifications,
  initialCollapsed = false,
  children,
}: {
  nav: NavGroup[];
  user: ShellUser;
  notifications: Promise<ShellNotification[]>;
  /** desktop sidebar state, read from the "sidebar" cookie on the server (no flash) */
  initialCollapsed?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const toggle = () => {
    const next = !collapsed;
    document.cookie = `sidebar=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
    setCollapsed(next);
  };

  return (
    <div className={`min-h-dvh transition-[padding] duration-200 ${collapsed ? "lg:pl-[4.75rem]" : "lg:pl-[17rem]"}`}>
      <aside className={`fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 lg:block ${collapsed ? "w-[4.75rem]" : "w-[17rem]"}`}>
        <Sidebar nav={nav} user={user} collapsed={collapsed} onToggle={toggle} />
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
              className="fixed inset-y-0 left-0 z-50 w-[min(17rem,85vw)] lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "tween", duration: 0.22 }}
              aria-label="মেনু"
            >
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="absolute right-3 top-5 z-10 rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
                aria-label="মেনু বন্ধ করুন"
              >
                <X className="size-5" />
              </button>
              <Sidebar nav={nav} user={user} collapsed={false} onNavigate={() => setOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <Topbar nav={nav} user={user} notifications={notifications} onMenu={() => setOpen(true)} collapsed={collapsed} onToggle={toggle} />
      {user.demo && (
        <p className="border-b border-amber/30 bg-amber/10 px-4 py-2 text-center text-sm text-amber-800">
          ডেমো ডেটা দেখানো হচ্ছে — ডাটাবেস যুক্ত নেই, কিছু সংরক্ষণ হবে না।
        </p>
      )}
      <main className="mx-auto w-full max-w-7xl px-3 pb-28 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:py-8">{children}</main>
      <DashboardTabBar onMenu={() => setOpen(true)} menuOpen={open} canMeals={nav.some((g) => g.items.some((i) => i.href === "/dashboard/meals"))} />
    </div>
  );
}

function Sidebar({
  nav,
  user,
  collapsed,
  onToggle,
  onNavigate,
}: {
  nav: NavGroup[];
  user: ShellUser;
  collapsed: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const isActive = (href: string) => (href === "/dashboard" ? pathname === href : onPath(pathname, href));

  return (
    <div className="flex h-full flex-col bg-navy-900 bg-[radial-gradient(120%_60%_at_0%_0%,rgb(37_99_235/0.25),transparent_60%)] text-white">
      <Link href="/" title="আলিফ ছাত্রাবাস" className={`flex items-center gap-3 border-b border-white/10 py-5 ${collapsed ? "justify-center px-2" : "px-5"}`}>
        <LogoMark src={user.logo} className="size-9 rounded-xl" />
        {!collapsed && (
          <span className="leading-tight">
            <span className="block font-bold">আলিফ ছাত্রাবাস</span>
            <span className="block text-xs text-white/55">মেস ম্যানেজমেন্ট</span>
          </span>
        )}
      </Link>

      <nav aria-label="ড্যাশবোর্ড মেনু" className={`scroll-dark flex-1 overflow-y-auto overflow-x-hidden py-4 ${collapsed ? "space-y-2 px-2" : "space-y-4 px-3"}`}>
        {nav.map((g) => {
          const isClosed = !collapsed && closed[g.label];
          return (
            <div key={g.label}>
              {collapsed ? (
                <div className="mx-auto mb-2 h-px w-8 bg-white/10" aria-hidden />
              ) : (
                <button
                  type="button"
                  onClick={() => setClosed((c) => ({ ...c, [g.label]: !c[g.label] }))}
                  className="flex w-full items-center justify-between rounded-md px-2 py-1 text-xs font-semibold text-white/45 hover:text-white/70"
                  aria-expanded={!isClosed}
                >
                  {g.label}
                  <ChevronDown className={`size-3.5 transition-transform ${isClosed ? "-rotate-90" : ""}`} />
                </button>
              )}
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
                          aria-label={collapsed ? item.label : undefined}
                          title={collapsed ? `${item.label}${item.built ? "" : " (শীঘ্রই)"}` : undefined}
                          className={`group relative flex items-center rounded-lg py-2.5 text-sm transition-colors ${collapsed ? "justify-center px-0" : "gap-3 px-3"} ${
                            active ? "bg-[linear-gradient(135deg,#2563eb,#0ea5e9)] font-semibold text-white shadow-[0_8px_20px_-10px_rgb(37_99_235/0.9)]" : "text-white/70 hover:bg-white/5 hover:text-white"
                          }`}
                        >
                          
                          <Icon className={`size-[1.1rem] shrink-0 ${active ? "text-white" : "text-white/55 group-hover:text-white/85"} ${!item.built && collapsed ? "opacity-50" : ""}`} aria-hidden />
                          {!collapsed && (
                            <>
                              <span className="flex-1">{item.label}</span>
                              {!item.built && <span className="rounded bg-white/10 px-1.5 py-0.5 text-[0.65rem] text-white/50">শীঘ্রই</span>}
                            </>
                          )}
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
        <div className={`flex items-center rounded-lg py-2 ${collapsed ? "justify-center" : "gap-3 px-2"}`} title={collapsed ? `${user.name} — ${user.roleLabel}` : undefined}>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 font-bold">{user.name.slice(0, 1)}</span>
          {!collapsed && (
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-semibold">{user.name}</span>
              <span className="block truncate text-xs text-white/55">{user.roleLabel}</span>
            </span>
          )}
        </div>
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            className={`mt-1 flex w-full items-center rounded-lg py-2 text-sm text-white/60 hover:bg-white/5 hover:text-white ${collapsed ? "justify-center" : "gap-3 px-3"}`}
            aria-label={collapsed ? "মেনু বড় করুন" : "মেনু ছোট করুন"}
            title={collapsed ? "মেনু বড় করুন" : "মেনু ছোট করুন"}
          >
            {collapsed ? <PanelLeftOpen className="size-[1.1rem]" /> : <><PanelLeftClose className="size-[1.1rem]" /> মেনু ছোট করুন</>}
          </button>
        )}
      </div>
    </div>
  );
}

function Topbar({
  nav,
  user,
  notifications,
  onMenu,
  collapsed,
  onToggle,
}: {
  nav: NavGroup[];
  user: ShellUser;
  notifications: Promise<ShellNotification[]>;
  onMenu: () => void;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const pathname = usePathname();
  const search = useSearchParams();
  const router = useRouter();

  const crumb = breadcrumb(nav, pathname);
  const [thisMonth] = useState(() => new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 7));
  const monthValue = search.get("m") ?? thisMonth;

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur">
      <div className="flex h-14 items-center gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6 lg:px-8">
        <button type="button" onClick={onMenu} className="btn-ghost -ml-2 px-2 lg:hidden" aria-label="মেনু খুলুন">
          <Menu className="size-5" />
        </button>
        <button
          type="button"
          onClick={onToggle}
          className="btn-ghost -ml-2 hidden px-2 lg:inline-flex"
          aria-label={collapsed ? "মেনু বড় করুন" : "মেনু ছোট করুন"}
          title={collapsed ? "মেনু বড় করুন" : "মেনু ছোট করুন"}
        >
          {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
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
      .find((i) => (i.href === "/dashboard" ? pathname === i.href : onPath(pathname, i.href)));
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

/** The bell fills in when the reminders arrive; the page never waits for it. */
function Notifications({ items }: { items: Promise<ShellNotification[]> }) {
  return (
    <Suspense fallback={<NotificationList items={[]} />}>
      <ResolvedNotifications items={items} />
    </Suspense>
  );
}

function ResolvedNotifications({ items }: { items: Promise<ShellNotification[]> }) {
  const list = use(items);
  useAlertOnNew(list);
  return <NotificationList items={list} />;
}

const SEEN_KEY = "alif-seen-notifications";

/** A short "ding" and a vibration when the bell has something it did not have before. */
function useAlertOnNew(items: ShellNotification[]) {
  useEffect(() => {
    const keys = items.map((i) => `${i.title}|${i.detail}`);
    let seen: string[] = [];
    try {
      seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    } catch {}
    const fresh = keys.filter((k) => !seen.includes(k));
    localStorage.setItem(SEEN_KEY, JSON.stringify(keys.slice(0, 50)));
    if (!fresh.length || seen.length === 0 && localStorage.getItem(`${SEEN_KEY}-init`) === null) {
      localStorage.setItem(`${SEEN_KEY}-init`, "1"); // first visit: remember quietly
      return;
    }
    try {
      navigator.vibrate?.([140, 70, 140]);
    } catch {}
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const tone = (freq: number, at: number) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.35);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + at);
        o.stop(ctx.currentTime + at + 0.4);
      };
      tone(880, 0);
      tone(1320, 0.16);
      setTimeout(() => ctx.close(), 900);
    } catch {}
  }, [items]);
}

function NotificationList({ items }: { items: ShellNotification[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} className="btn-ghost relative px-2.5" aria-label={`বিজ্ঞপ্তি (${items.length})`} aria-expanded={open}>
        <Bell className="size-5" />
        {items.length > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-[1.1rem] min-w-[1.1rem] items-center justify-center rounded-full bg-danger px-1 text-[0.65rem] font-bold leading-none text-white ring-2 ring-surface">
            {items.length > 9 ? "৯+" : items.length}
          </span>
        )}
      </button>
      {open && (
        /* Phones: a full-width sheet under the header (works whether `fixed` is measured from the screen or from the
           blurred header). Wider screens: a dropdown under the bell. */
        <div
          role="dialog"
          aria-label="বিজ্ঞপ্তি"
          className="fixed inset-x-2 top-[3.75rem] z-50 flex max-h-[calc(100vh-5.5rem)] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:max-h-[32rem] sm:w-96"
        >
          <p className="flex shrink-0 items-center justify-between border-b border-line px-4 py-3 text-base font-bold text-navy">
            বিজ্ঞপ্তি
            {items.length > 0 && <span className="rounded-full bg-danger/10 px-2 py-0.5 text-xs font-bold text-danger">{items.length}টি</span>}
          </p>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">নতুন কিছু নেই</p>
          ) : (
            <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto overscroll-contain">
              {items.map((n, i) => (
                <li key={i}>
                  <Link href={n.href} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-3.5 hover:bg-canvas active:bg-canvas">
                    <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-danger" />
                    <span className="min-w-0">
                      <span className="block text-[0.95rem] font-semibold leading-snug text-navy">{n.title}</span>
                      <span className="mt-0.5 block break-words text-sm leading-snug text-slate">{n.detail}</span>
                    </span>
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
        {user.photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL
          <img src={user.photo} alt="" className="size-8 rounded-full object-cover" />
        ) : (
          <span className="flex size-8 items-center justify-center rounded-full bg-[linear-gradient(135deg,#2563eb,#22d3ee)] text-sm font-bold text-white">{user.name.slice(0, 1)}</span>
        )}
        <ChevronDown className="hidden size-4 text-muted sm:block" />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
          <div className="border-b border-line px-4 py-3">
            <p className="font-semibold text-navy">{user.name}</p>
            <p className="text-xs text-muted">{user.roleLabel}</p>
          </div>
          <Link href="/dashboard/me" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-canvas">
            <Wallet className="size-4 text-muted" /> আমার হিসাব
          </Link>
          <Link href="/dashboard/profile" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-canvas">
            <UserRound className="size-4 text-muted" /> আমার প্রোফাইল
          </Link>
          <Link href="/" className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-canvas">
            <Building2 className="size-4 text-muted" /> ওয়েবসাইট দেখুন
          </Link>
          {!user.demo && (
            <form action={signOut} className="border-t border-line">
              <Submit pendingText="বের হচ্ছেন…" className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-danger hover:bg-danger/5 disabled:opacity-70">
                <LogOut className="size-4" /> লগআউট
              </Submit>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

/** Phone-only bottom bar: the pages members open most, plus the full menu. */
function DashboardTabBar({ onMenu, menuOpen, canMeals }: { onMenu: () => void; menuOpen: boolean; canMeals: boolean }) {
  const path = usePathname();
  const tabs = [
    { href: "/dashboard/me", label: "হিসাব", icon: Wallet },
    canMeals
      ? { href: "/dashboard/meals", label: "মিল", icon: UtensilsCrossed }
      : { href: "/dashboard/cleaning", label: "টয়লেট", icon: Sparkles },
    { href: "/dashboard/market", label: "বাজার", icon: ShoppingBasket },
    { href: "/dashboard/profile", label: "প্রোফাইল", icon: UserRound },
  ];
  return (
    <BottomBar
      items={[
        ...tabs.map((t) => ({ key: t.href, href: t.href, label: t.label, icon: t.icon, active: !menuOpen && onPath(path, t.href) })),
        { key: "menu", label: "মেনু", icon: Menu, active: menuOpen, onClick: onMenu, expanded: menuOpen },
      ]}
    />
  );
}
