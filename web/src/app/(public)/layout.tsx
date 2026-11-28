import { Suspense } from "react";
import { Logo, MobileTabBar, SiteFooter, SiteHeader } from "@/components/site-header";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* the header highlights the current page, which is only known at request time */}
      <Suspense
        fallback={
          <header className="sticky top-0 z-40 border-b border-white/60 bg-paper/80 backdrop-blur-xl">
            <div className="mx-auto flex h-16 max-w-7xl items-center px-4"><Logo /></div>
          </header>
        }
      >
        <SiteHeader />
      </Suspense>
      {children}
      <SiteFooter />
      <Suspense fallback={null}>
        <MobileTabBar />
      </Suspense>
    </>
  );
}
