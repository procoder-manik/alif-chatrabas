import { Suspense } from "react";
import { Logo, MobileTabBar, SiteFooter, SiteHeader } from "@/components/site-header";
import { getSiteInfo } from "@/lib/data/public";
import { publicUrl } from "@/lib/media";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  // cached for everyone (see getSiteInfo) — the logo is set on the dashboard's settings page
  const logo = publicUrl("gallery", (await getSiteInfo()).logo);
  return (
    <>
      {/* the header highlights the current page, which is only known at request time */}
      <Suspense
        fallback={
          <header className="sticky top-0 z-40 border-b border-white/60 bg-paper/80 backdrop-blur-xl">
            <div className="mx-auto flex h-16 max-w-7xl items-center px-4"><Logo src={logo} /></div>
          </header>
        }
      >
        <SiteHeader logo={logo} />
      </Suspense>
      {children}
      <SiteFooter logo={logo} />
      <Suspense fallback={null}>
        <MobileTabBar />
      </Suspense>
    </>
  );
}
