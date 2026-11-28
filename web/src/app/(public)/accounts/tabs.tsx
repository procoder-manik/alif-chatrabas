"use client";

import { useState } from "react";
import { PrintActions } from "@/components/print-actions";

/** Simple tab strip: all panels are rendered on the server, only one is shown at a time. */
export function Tabs({ tabs, print }: { tabs: { key: string; label: string; content: React.ReactNode }[]; print?: string }) {
  const [active, setActive] = useState(tabs[0]?.key);
  return (
    <div>
      <div role="tablist" aria-label="হিসাবের ভাগ" className="print:hidden scroll-x -mx-4 flex gap-2 px-4 pb-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active === t.key}
            onClick={() => setActive(t.key)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
              active === t.key
                ? "bg-[linear-gradient(135deg,#2563eb,#0ea5e9)] text-white shadow-[0_6px_14px_-6px_rgb(37_99_235/0.8)]"
                : "border border-white bg-white text-ink-soft shadow-[var(--shadow-soft)] hover:text-brand-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {print && active && <PrintActions target={`print-${active}`} fileName={`${print}-${active}`} className="mt-4" />}
      {tabs.map((t) => (
        <div key={t.key} role="tabpanel" hidden={active !== t.key} className="mt-5">
          {t.content}
        </div>
      ))}
    </div>
  );
}
