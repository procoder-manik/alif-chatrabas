import type { Role } from "@/lib/data/viewer";

/**
 * Dashboard navigation — one place for every module, who sees it, and whether it is built.
 * Unbuilt modules still have a route (/dashboard/[module]) that explains what is coming.
 */
export type NavIcon =
  | "overview" | "profile" | "wallet" | "meals" | "market" | "grocery" | "cleaning" | "rice"
  | "deposits" | "statement" | "cashbook" | "bills" | "expenses" | "fines" | "fund" | "invoices" | "reports"
  | "members" | "managers" | "rooms" | "rent" | "feasts" | "gallery" | "notices" | "rules" | "activity" | "settings";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  /** Who sees it; omitted = every signed-in member. */
  roles?: Role[];
  built: boolean;
  description: string;
};

export type NavGroup = { label: string; items: NavItem[] };

const MANAGERS: Role[] = ["admin", "monitor", "meal_manager", "online_manager"];
const ADMIN: Role[] = ["admin", "monitor"];

export const NAV: NavGroup[] = [
  {
    label: "শুরু",
    items: [
      { href: "/dashboard", label: "সারসংক্ষেপ", icon: "overview", roles: [...MANAGERS, "dev_manager"], built: true, description: "মেসের পুরো মাসের এক নজরে অবস্থা" },
      { href: "/dashboard/me", label: "আমার হিসাব", icon: "wallet", built: true, description: "নিজের ব্যালেন্স, মিল, চাল ও দায়িত্ব" },
      { href: "/dashboard/profile", label: "আমার প্রোফাইল", icon: "profile", built: true, description: "ছবি, যোগাযোগ, রক্তের গ্রুপ, সোশ্যাল লিংক ও NID" },
    ],
  },
  {
    label: "দৈনিক কাজ",
    items: [
      { href: "/dashboard/meals", label: "মিল এন্ট্রি", icon: "meals", roles: MANAGERS, built: true, description: "প্রতিদিনের দুপুর, রাত ও গেস্ট মিল" },
      { href: "/dashboard/market", label: "বাজার", icon: "market", built: true, description: "বাজারের দায়িত্ব, দৈনিক বাজার তালিকা, খরচ ও অনুমোদন" },
      { href: "/dashboard/rice", label: "চাল", icon: "rice", roles: MANAGERS, built: true, description: "চালের মজুত, জমা ও সদস্যভিত্তিক খরচ" },
      { href: "/dashboard/cleaning", label: "টয়লেট পরিষ্কার", icon: "cleaning", built: true, description: "সাপ্তাহিক পালা, সম্পন্ন, মিস ও বদলি" },
      { href: "/dashboard/expenses", label: "অন্যান্য খরচ", icon: "expenses", roles: MANAGERS, built: true, description: "খালা, খড়ি, সাবানসহ ভাগাভাগির খরচ" },
    ],
  },
  {
    label: "হিসাব",
    items: [
      { href: "/dashboard/deposits", label: "জমা", icon: "deposits", roles: MANAGERS, built: true, description: "সদস্যদের টাকা ও চাল জমা" },
      { href: "/dashboard/period", label: "মাসিক হিসাব", icon: "statement", roles: MANAGERS, built: true, description: "সবার মাসিক হিসাব, মিল রেট ও ব্যালেন্স" },
      { href: "/dashboard/cashbook", label: "অনলাইন হিসাব", icon: "cashbook", roles: MANAGERS, built: true, description: "ম্যানেজারের ক্যাশবুক, সংগ্রহ, খরচ ও হস্তান্তর" },
      { href: "/dashboard/bills", label: "বিদ্যুৎ ও বিল", icon: "bills", roles: MANAGERS, built: true, description: "বিদ্যুৎ, গ্যাস, পানি, ইন্টারনেট বিল ও পরিশোধ" },
      { href: "/dashboard/fines", label: "জরিমানা", icon: "fines", roles: MANAGERS, built: true, description: "নিয়ম অনুযায়ী প্রস্তাবিত ও দেওয়া জরিমানা" },
      { href: "/dashboard/fund", label: "উন্নয়ন ফান্ড", icon: "fund", roles: [...MANAGERS, "dev_manager"], built: true, description: "উন্নয়ন ফি, অনুদান, মেরামত ও কেনাকাটা" },
      { href: "/dashboard/invoices", label: "ইনভয়েস", icon: "invoices", built: true, description: "মাসিক ইনভয়েস, PDF ও সংস্করণের ইতিহাস" },
      { href: "/dashboard/reports", label: "রিপোর্ট", icon: "reports", roles: MANAGERS, built: true, description: "দৈনিক, মাসিক, আর্থিক ও বাজারের রিপোর্ট" },
    ],
  },
  {
    label: "মেস",
    items: [
      { href: "/dashboard/members", label: "সদস্য", icon: "members", roles: MANAGERS, built: true, description: "সদস্য তালিকা, লগইন যুক্ত করার অনুরোধ ও অনুমোদন" },
      { href: "/dashboard/managers", label: "ম্যানেজার", icon: "managers", roles: ADMIN, built: true, description: "প্রতি মাসের মিল ম্যানেজার, অন্যান্য দায়িত্ব ও নতুন মাস খোলা" },
      { href: "/dashboard/rent", label: "রুম ভাড়া", icon: "rent", roles: ADMIN, built: true, description: "কে অগ্রিম, কে মাস শেষে দেন, কার ভাড়া বাকি" },
      { href: "/dashboard/grocery", label: "গ্রোসারি ও মেনু", icon: "grocery", roles: MANAGERS, built: true, description: "মেনু, প্রতিদিনের বাজারের তালিকা ও আইটেমের দাম" },
      { href: "/dashboard/rooms", label: "রুম", icon: "rooms", roles: MANAGERS, built: true, description: "রুম, ভাড়া, ধারণক্ষমতা ও বরাদ্দ" },
      { href: "/dashboard/feasts", label: "ফিস্ট", icon: "feasts", built: true, description: "মাসিক ফিস্ট, মেনু, বাজেট ও অংশগ্রহণকারী" },
      { href: "/dashboard/gallery", label: "গ্যালারি", icon: "gallery", roles: ADMIN, built: true, description: "অনুষ্ঠানের অ্যালবাম, ছবি ও ভিডিও" },
      { href: "/dashboard/notices", label: "নোটিশ", icon: "notices", roles: MANAGERS, built: true, description: "নোটিশ ও হোমপেজের চলমান ঘোষণা" },
      { href: "/dashboard/rules", label: "নিয়মাবলী", icon: "rules", roles: ADMIN, built: true, description: "মেসের নিয়ম যোগ ও সম্পাদনা" },
    ],
  },
  {
    label: "সিস্টেম",
    items: [
      { href: "/dashboard/activity", label: "কার্যক্রম লগ", icon: "activity", roles: ADMIN, built: true, description: "কে কখন কী বদলেছে" },
      { href: "/dashboard/settings", label: "ওয়েবসাইট ও যোগাযোগ", icon: "settings", roles: ADMIN, built: true, description: "লোগো, ঠিকানা, ম্যাপ ও যোগাযোগের নম্বর" },
    ],
  },
];

export function visibleNav(roles: Role[]): NavGroup[] {
  return NAV.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.roles || i.roles.some((r) => roles.includes(r))),
  })).filter((g) => g.items.length > 0);
}

export function findNavItem(path: string): NavItem | undefined {
  const all = NAV.flatMap((g) => g.items);
  return all.find((i) => i.href === path) ?? all.filter((i) => i.href !== "/dashboard" && path.startsWith(i.href)).sort((a, b) => b.href.length - a.href.length)[0];
}

export const ROLE_LABEL: Record<Role, string> = {
  admin: "অ্যাডমিন",
  monitor: "মেস মনিটর",
  meal_manager: "মিল ম্যানেজার",
  online_manager: "অনলাইন ম্যানেজার",
  dev_manager: "ডেভেলপমেন্ট ম্যানেজার",
  member: "সদস্য",
};
