"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/** Asma-ul-Husna and short dhikr — one is shown at random each time a page is loading. */
const LINES: { name: string; meaning: string }[] = [
  { name: "আল্লাহ সর্বশক্তিমান", meaning: "তিনি সব কিছুর উপর ক্ষমতাবান" },
  { name: "আলহামদুলিল্লাহ", meaning: "সকল প্রশংসা আল্লাহর" },
  { name: "সুবহানাল্লাহ", meaning: "আল্লাহ পবিত্র ও মহান" },
  { name: "আল্লাহু আকবার", meaning: "আল্লাহ সবচেয়ে মহান" },
  { name: "আর-রহমান", meaning: "পরম দয়ালু" },
  { name: "আর-রহিম", meaning: "অসীম দয়াময়" },
  { name: "আল-মালিক", meaning: "সর্বময় অধিপতি" },
  { name: "আল-কুদ্দুস", meaning: "পবিত্রতম" },
  { name: "আস-সালাম", meaning: "শান্তির উৎস" },
  { name: "আল-আজিজ", meaning: "মহাপরাক্রমশালী" },
  { name: "আল-খালিক", meaning: "সৃষ্টিকর্তা" },
  { name: "আল-গাফফার", meaning: "পরম ক্ষমাশীল" },
  { name: "আর-রাজ্জাক", meaning: "রিজিকদাতা" },
  { name: "আল-আলিম", meaning: "সর্বজ্ঞ" },
  { name: "আস-সামি", meaning: "সর্বশ্রোতা" },
  { name: "আল-বাসির", meaning: "সর্বদ্রষ্টা" },
  { name: "আল-লতিফ", meaning: "সূক্ষ্মদর্শী ও কোমল" },
  { name: "আল-হাকিম", meaning: "প্রজ্ঞাময়" },
  { name: "আল-ওয়াদুদ", meaning: "প্রেমময়" },
  { name: "আল-কারিম", meaning: "মহানুভব" },
  { name: "আল-হাফিজ", meaning: "রক্ষাকর্তা" },
  { name: "আল-কাদির", meaning: "সর্বশক্তিমান" },
];

// The admin's on/off setting (on by default), streamed in by <LoaderSetting> in the root layout.
let showNames = true;
const listeners = new Set<() => void>();
const subscribeNames = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

/** Reads the admin's on/off setting once in the browser (keeps the root layout free of data calls). */
export function LoaderPrefs() {
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    createClient()
      .rpc("public_site_info")
      .maybeSingle()
      .then(({ data }) => {
        const on = (data as { show_allah_names?: boolean } | null)?.show_allah_names ?? true;
        if (on === showNames) return;
        showNames = on;
        listeners.forEach((cb) => cb());
      });
  }, []);
  return null;
}

// A new random line for every loading screen. The server snapshot is -1 so the
// prerendered page and the first client render agree; the line fades in after.
let pick = Math.floor(Math.random() * LINES.length);
const noop = () => () => {};

export function Loading({ label = "একটু অপেক্ষা করুন…" }: { label?: string }) {
  const names = useSyncExternalStore(subscribeNames, () => showNames, () => true);
  const i = useSyncExternalStore(noop, () => pick, () => -1);
  useEffect(() => () => {
    pick = (pick + 1 + Math.floor(Math.random() * (LINES.length - 1))) % LINES.length;
  }, []);
  const line = names && i >= 0 ? LINES[i] : null;

  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center gap-5 px-4 py-16 text-center">
      <span className="relative flex size-16 items-center justify-center">
        <span className="loader-ring absolute inset-0 rounded-full border-[3px] border-brand/15 border-t-brand border-r-cyan-400" />
        <span className="loader-core size-8 rounded-full bg-[linear-gradient(135deg,#1d4ed8,#2563eb_45%,#22d3ee)] shadow-[0_6px_18px_-6px_rgb(37_99_235/0.9)]" />
      </span>
      <div className="min-h-14">
        {line ? (
          <div key={i} className="loader-text">
            <p className="display text-xl font-bold text-ink">{line.name}</p>
            <p className="mt-1 text-sm text-ink-soft">{line.meaning}</p>
          </div>
        ) : (
          <p className="loader-text text-sm text-muted">{label}</p>
        )}
      </div>
    </div>
  );
}
