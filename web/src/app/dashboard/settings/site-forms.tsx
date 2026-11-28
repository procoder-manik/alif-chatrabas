"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImageUp, Plus, Trash2 } from "lucide-react";
import { ActionForm, Submit } from "@/components/forms";
import { Field } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { extOf, shrinkImage } from "@/lib/image-resize";
import type { ContactNumber } from "@/lib/data/public";
import { saveSiteInfo, setLoaderNames, setLogo } from "./actions";

export function LogoUploader({ url }: { url: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const upload = (raw: File) =>
    start(async () => {
      const file = await shrinkImage(raw, 512, 0.92);
      if (file.size > 2 * 1024 * 1024) return setMsg({ ok: false, text: "লোগো ২ MB-এর মধ্যে দিন।" });
      const path = `site/logo-${Date.now()}.${extOf(file)}`;
      const { error } = await createClient().storage.from("gallery").upload(path, file, { contentType: file.type });
      if (error) return setMsg({ ok: false, text: `আপলোড হয়নি: ${error.message}` });
      const r = await setLogo(path);
      setMsg({ ok: !!r.ok, text: r.error ?? r.message ?? "" });
      router.refresh();
    });
  return (
    <div className="flex flex-wrap items-center gap-5">
      <span className="flex size-24 items-center justify-center overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#2563eb,#22d3ee)] shadow-[0_10px_24px_-10px_rgb(37_99_235/0.8)]">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL
          <img src={url} alt="লোগো" className="size-full object-cover" />
        ) : (
          <span className="text-xs font-medium text-white/85">লোগো নেই</span>
        )}
      </span>
      <div className="space-y-2">
        <div className="flex gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={pending} className="btn-outline">
            <ImageUp className="size-4" /> {pending ? "আপলোড হচ্ছে…" : url ? "লোগো বদলান" : "লোগো দিন"}
          </button>
          {url && (
            <button type="button" disabled={pending} onClick={() => start(async () => { const r = await setLogo(null); setMsg({ ok: !!r.ok, text: r.error ?? r.message ?? "" }); router.refresh(); })} className="btn-ghost text-danger">
              <Trash2 className="size-4" /> সরান
            </button>
          )}
        </div>
        <p className="text-xs text-muted">বর্গাকার ছবি (PNG/JPG/WebP) ভালো দেখায়। না দিলে নীল আইকন দেখাবে।</p>
        {msg && <p role={msg.ok ? "status" : "alert"} className={`text-xs ${msg.ok ? "text-emerald-600" : "text-danger"}`}>{msg.text}</p>}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) upload(f);
        }}
      />
    </div>
  );
}

const SUGGESTED = ["মেস মনিটর", "মেস মালিক", "উন্নয়ন ম্যানেজার", "মিল ম্যানেজার", "যোগাযোগ"];

export function SiteInfoForm({ address, location, mapUrl, numbers }: { address: string; location: string; mapUrl: string; numbers: ContactNumber[] }) {
  const [rows, setRows] = useState<ContactNumber[]>(numbers.length ? numbers : [{ label: "মেস মালিক", number: "", whatsapp: false, public: true }]);
  const update = (i: number, patch: Partial<ContactNumber>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <ActionForm action={saveSiteInfo} keep className="space-y-5">
      <input type="hidden" name="numbers" value={JSON.stringify(rows.filter((r) => r.number.trim()))} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="ঠিকানা">
          <input name="address" defaultValue={address} required className="field" placeholder="মির্জাপুর, দিনাজপুর" />
        </Field>
        <Field label="ম্যাপের লিংক" hint="Google Maps-এ জায়গাটি খুলে ‘Share’ থেকে লিংক কপি করুন">
          <input name="map_url" type="url" defaultValue={mapUrl} className="field" placeholder="https://maps.app.goo.gl/…" />
        </Field>
        <div className="sm:col-span-2">
          <Field label="কীভাবে আসবেন (ঐচ্ছিক)">
            <textarea name="location" rows={2} defaultValue={location} className="field" placeholder="যেমন: হাজী দানেশ মোড় থেকে ৫ মিনিট হাঁটা, মসজিদের পাশের গলি" />
          </Field>
        </div>
      </div>

      <fieldset>
        <legend className="text-sm font-semibold text-navy">যোগাযোগের নম্বর</legend>
        <p className="mt-0.5 text-xs text-muted">‘সবাই দেখবে’ বন্ধ থাকলে নম্বরটি শুধু লগইন করা সদস্যরা দেখবেন।</p>
        <datalist id="number-labels">{SUGGESTED.map((s) => <option key={s} value={s} />)}</datalist>
        <ul className="mt-3 space-y-3">
          {rows.map((r, i) => (
            <li key={i} className="grid gap-2 rounded-2xl border border-line bg-canvas/60 p-3 sm:grid-cols-[1fr_1fr_auto]">
              <input list="number-labels" value={r.label} onChange={(e) => update(i, { label: e.target.value })} className="field" placeholder="পরিচয় (যেমন: মেস মালিক)" aria-label="নম্বরের পরিচয়" />
              <input type="tel" value={r.number} onChange={(e) => update(i, { number: e.target.value })} className="field" placeholder="০১৭XXXXXXXX" aria-label="ফোন নম্বর" />
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!r.whatsapp} onChange={(e) => update(i, { whatsapp: e.target.checked })} className="size-4 accent-[#16a34a]" /> হোয়াটসঅ্যাপ</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!r.public} onChange={(e) => update(i, { public: e.target.checked })} className="size-4 accent-navy" /> সবাই দেখবে</label>
                <button type="button" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} className="btn-ghost h-8 px-2 text-danger" aria-label="নম্বর মুছুন"><Trash2 className="size-4" /></button>
              </div>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setRows((x) => [...x, { label: "", number: "", whatsapp: false, public: false }])} className="btn-outline mt-3">
          <Plus className="size-4" /> আরেকটি নম্বর
        </button>
      </fieldset>
      <Submit>সংরক্ষণ করুন</Submit>
    </ActionForm>
  );
}

export function LoaderNamesToggle({ on }: { on: boolean }) {
  const [value, setValue] = useState(on);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const flip = () => {
    const next = !value;
    setValue(next);
    start(async () => {
      const r = await setLoaderNames(next);
      if (r.error) setValue(!next);
      setMsg({ ok: !r.error, text: r.error ?? r.message ?? "" });
    });
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="max-w-xl text-sm text-ink-soft">
        চালু থাকলে পাতা খোলার সময় প্রতিবার আল্লাহর একটি গুণবাচক নাম বা জিকির দেখাবে (যেমন: আর-রহমান — পরম দয়ালু)।
        বন্ধ করলে শুধু “একটু অপেক্ষা করুন…” লেখা দেখাবে।
        {msg && <p className={`mt-2 font-medium ${msg.ok ? "text-emerald-700" : "text-danger"}`}>{msg.text}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label="লোডিংয়ে আল্লাহর গুণবাচক নাম"
        disabled={pending}
        onClick={flip}
        className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${value ? "bg-brand" : "bg-line"} disabled:opacity-60`}
      >
        <span className={`inline-block size-6 rounded-full bg-white shadow transition-transform ${value ? "translate-x-7" : "translate-x-1"}`} />
      </button>
    </div>
  );
}
