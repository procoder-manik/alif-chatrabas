"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const DISMISS_KEY = "alif-install-dismissed";

/** Registers the service worker and offers "install as app" (Android/desktop button, iPhone instructions). */
export function PwaSetup() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    const dismissed = Number(localStorage.getItem(DISMISS_KEY) ?? 0) > Date.now() - 7 * 86_400_000;
    if (standalone || dismissed) return;

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallEvent);
      setHidden(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const onInstalled = () => setHidden(true);
    window.addEventListener("appinstalled", onInstalled);

    // iPhone/iPad Safari has no install prompt — show the "Add to Home Screen" hint instead.
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
    let t: ReturnType<typeof setTimeout> | undefined;
    if (isIos) t = setTimeout(() => (setIos(true), setHidden(false)), 4000);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      if (t) clearTimeout(t);
    };
  }, []);

  if (hidden) return null;
  const close = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setHidden(true);
  };
  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    setPrompt(null);
    setHidden(true);
  };

  return (
    <div role="dialog" aria-label="অ্যাপ ইনস্টল" className="fixed inset-x-3 bottom-24 z-40 mx-auto max-w-md rounded-3xl bg-white p-4 shadow-[0_18px_40px_-16px_rgb(15_27_61/0.45)] ring-1 ring-line lg:bottom-6">
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static icon */}
        <img src="/icons/icon-192.png" alt="" className="size-12 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <p className="font-bold text-navy">অ্যাপ হিসেবে ইনস্টল করুন</p>
          {ios ? (
            <p className="mt-0.5 text-sm text-slate">
              নিচের <Share className="inline size-4 align-text-bottom" aria-label="শেয়ার" /> চেপে <b>Add to Home Screen</b> বাছুন।
            </p>
          ) : (
            <p className="mt-0.5 text-sm text-slate">ফোনের হোম স্ক্রিন থেকে এক চাপে খুলুন — অ্যাপের মতো।</p>
          )}
        </div>
        <button type="button" onClick={close} className="btn-ghost -mr-1 -mt-1 h-8 px-2 text-muted" aria-label="বন্ধ করুন">
          <X className="size-4" />
        </button>
      </div>
      {!ios && (
        <button type="button" onClick={install} className="btn-primary mt-3 h-11 w-full">
          <Download className="size-4" /> ইনস্টল করুন
        </button>
      )}
    </div>
  );
}
