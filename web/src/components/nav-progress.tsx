"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Thin bar at the top of the screen from the moment a link is tapped until the next page shows. */
export function NavProgress() {
  const path = usePathname();
  const search = useSearchParams().toString();
  const here = `${path}?${search}`;
  const [loading, setLoading] = useState(false);
  const [seen, setSeen] = useState(here);
  if (seen !== here) {
    setSeen(here);
    setLoading(false);
  }

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      setLoading(true);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // never hang forever (e.g. a link that opened a file)
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setLoading(false), 10_000);
    return () => clearTimeout(t);
  }, [loading]);

  return loading ? <div className="nav-progress" role="progressbar" aria-label="পাতা খুলছে" /> : null;
}
