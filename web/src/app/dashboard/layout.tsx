import { Suspense } from "react";
import { cookies } from "next/headers";
import { Loading } from "@/components/loading";
import { AppShell, type ShellNotification } from "@/components/shell/app-shell";
import { getMyDuties } from "@/lib/data/dashboard";
import { getMyReminders } from "@/lib/data/reminders";
import { getViewer } from "@/lib/data/viewer";
import { dateBn, todayBD } from "@/lib/format";
import { ROLE_LABEL, visibleNav } from "@/lib/nav";
import { publicUrl } from "@/lib/media";
import { getSiteInfo } from "@/lib/data/public";

async function DashboardChrome({ children }: { children: React.ReactNode }) {
  const [viewer, site, cookieStore] = await Promise.all([getViewer(), getSiteInfo(), cookies()]);
  // Started now, shown in the bell when ready — the page itself does not wait for these.
  const notifications = loadNotifications(viewer);
  const mainRole = viewer.roles.find((r) => r !== "member") ?? "member";
  const collapsed = cookieStore.get("sidebar")?.value === "collapsed";
  return (
    <AppShell
      nav={visibleNav(viewer.roles)}
      user={{ name: viewer.name, roleLabel: ROLE_LABEL[mainRole], demo: viewer.demo, photo: publicUrl("avatars", viewer.photo, 320), logo: publicUrl("gallery", site.logo, 256) }}
      notifications={notifications}
      initialCollapsed={collapsed}
    >
      {children}
    </AppShell>
  );
}

async function loadNotifications(viewer: Awaited<ReturnType<typeof getViewer>>): Promise<ShellNotification[]> {
  const [duties, reminders] = await Promise.all([getMyDuties(viewer.memberId), getMyReminders(viewer)]);
  const today = todayBD();
  const soon = new Date(Date.parse(`${today}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
  return [
    ...reminders,
    ...duties
      .filter((d) => d.date >= today && d.date <= soon && d.status === "assigned")
      .map((d) => ({
        title: d.kind === "market" ? "আপনার বাজারের দায়িত্ব" : "আপনার টয়লেট পরিষ্কারের দায়িত্ব",
        detail: `${dateBn(d.date, true)}${d.detail ? ` — ${d.detail}` : ""}`,
        href: "/dashboard/me",
      })),
  ];
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <DashboardChrome>{children}</DashboardChrome>
    </Suspense>
  );
}
