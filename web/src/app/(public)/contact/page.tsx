import { Suspense } from "react";
import type { Metadata } from "next";
import { ClipboardCheck, MapPin, Navigation, Phone, PhoneCall, Users } from "lucide-react";
import { Loading } from "@/components/loading";
import { BrandIcon, WHATSAPP_PATH } from "@/components/social-icons";
import { getLeaders, getMessContacts, getSiteInfo } from "@/lib/data/public";
import { publicUrl, whatsappLink } from "@/lib/media";
import { ApplyForm } from "./apply-form";

export const metadata: Metadata = { title: "যোগাযোগ" };

const ROLE_BN: Record<string, string> = { monitor: "মেস মনিটর", online_manager: "অনলাইন ম্যানেজার" };
const STEPS = [
  { icon: ClipboardCheck, title: "আবেদন করুন", text: "নিচের ফর্মে নাম ও মোবাইল দিন" },
  { icon: PhoneCall, title: "ফোন পাবেন", text: "সিট খালি থাকলে মেস মনিটর ফোন করবেন" },
  { icon: Users, title: "মেসে আসুন", text: "রুম দেখে, নিয়ম জেনে যোগ দিন" },
];
const asciiDigits = (s: string) => s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[\s-]/g, "");

async function ContactContent() {
  const [site, leaders, contacts] = await Promise.all([getSiteInfo(), getLeaders(), getMessContacts()]);
  const owner = contacts.find((c) => c.kind === "owner");
  const people = ["monitor", "online_manager"].map((r) => leaders.find((l) => l.role === r)).filter((x) => x !== undefined);
  const mapUrl = site.mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${site.address ?? "Mirzapur"}, Dinajpur`)}`;

  return (
    <main className="mx-auto max-w-7xl px-4 py-12">
      <p className="text-sm font-semibold text-brand-600">যোগাযোগ</p>
      <h1 className="display mt-1 text-4xl font-extrabold text-ink sm:text-5xl">চলুন কথা বলি</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-soft">মেসে সিট, ভাড়া বা অন্য যেকোনো বিষয়ে জানতে চাইলে ফোন করুন বা আবেদন করুন।</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.35fr]">
        <div className="space-y-6">
          <section className="tex tex-blue rounded-[2rem] p-7">
            <p className="flex items-center gap-2 text-sm font-medium text-white/85"><MapPin className="size-4" /> ঠিকানা</p>
            <address className="display mt-4 text-3xl font-bold not-italic leading-snug">{site.name}<br />{site.address}</address>
            {site.location && <p className="mt-3 whitespace-pre-line text-white/85">{site.location}</p>}
            <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-brand-600 hover:bg-brand-50">
              <Navigation className="size-4" /> ম্যাপে দেখুন
            </a>
          </section>

          {site.numbers.length > 0 && (
            <section className="rounded-[2rem] border border-white bg-white p-6 shadow-[var(--shadow-soft)]">
              <h2 className="display text-xl font-bold text-ink">ফোন করুন</h2>
              <ul className="mt-4 space-y-3">
                {site.numbers.map((n) => (
                  <li key={`${n.label}-${n.number}`} className="flex flex-wrap items-center gap-3 rounded-2xl bg-canvas p-3">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#2563eb,#22d3ee)] text-white"><Phone className="size-5" /></span>
                    <span className="min-w-0 flex-1 basis-[calc(100%-3.5rem)]">
                      <span className="block font-semibold text-ink">{n.label}</span>
                      <span className="block text-sm tabular-nums text-ink-soft">{n.number}</span>
                    </span>
                    <span className="flex flex-wrap gap-2">
                      <a href={`tel:${asciiDigits(n.number)}`} className="btn-outline h-9 px-3 text-sm" aria-label={`${n.label}-কে ফোন করুন`}><Phone className="size-4" /> কল</a>
                      {n.whatsapp && (
                        <a href={whatsappLink(asciiDigits(n.number))} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#25d366] px-3 text-sm font-semibold text-white hover:brightness-95" aria-label={`${n.label}-কে হোয়াটসঅ্যাপে লিখুন`}>
                          <BrandIcon d={WHATSAPP_PATH} /> হোয়াটসঅ্যাপ
                        </a>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(people.length > 0 || owner) && (
            <section className="rounded-[2rem] border border-white bg-white p-6 shadow-[var(--shadow-soft)]">
              <h2 className="display text-xl font-bold text-ink">দায়িত্বে আছেন</h2>
              <ul className="mt-4 space-y-3">
                {people.map((p) => {
                  const src = publicUrl("avatars", p.photo, 320);
                  return (
                    <li key={p.role} className="flex items-center gap-3 rounded-2xl bg-canvas p-3">
                      {src ? (
                        // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL
                        <img src={src} alt="" className="size-12 rounded-xl object-cover" />
                      ) : (
                        <span className="display flex size-12 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#2563eb,#22d3ee)] text-lg font-bold text-white">{p.name.slice(0, 1)}</span>
                      )}
                      <span>
                        <span className="block font-semibold text-ink">{p.name}</span>
                        <span className="block text-xs text-muted">{ROLE_BN[p.role]}</span>
                      </span>
                    </li>
                  );
                })}
                {owner && (
                  <li className="flex items-center gap-3 rounded-2xl bg-canvas p-3">
                    <span className="flex size-12 items-center justify-center rounded-xl bg-navy text-white"><Users className="size-5" /></span>
                    <span className="flex-1">
                      <span className="block font-semibold text-ink">{owner.name}</span>
                      <span className="block text-xs text-muted">{owner.title ?? "মেস মালিক"}</span>
                    </span>
                    {owner.phone && <a href={`tel:${asciiDigits(owner.phone)}`} className="btn-outline h-9 px-3 text-sm">{owner.phone}</a>}
                  </li>
                )}
              </ul>
            </section>
          )}
        </div>

        <div className="space-y-6">
          <ol className="grid gap-3 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex items-center gap-3 rounded-[1.5rem] border border-white bg-white p-4 shadow-[var(--shadow-soft)] sm:flex-col sm:items-start">
                <span className="relative flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#2563eb,#22d3ee)] text-white">
                  <s.icon className="size-5" />
                  <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-navy text-[0.65rem] font-bold">{i + 1}</span>
                </span>
                <span>
                  <span className="block font-semibold text-ink">{s.title}</span>
                  <span className="block text-sm text-muted">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <section aria-labelledby="apply" className="rounded-[2rem] border border-white bg-white p-6 shadow-[var(--shadow-soft)] sm:p-8">
            <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-600">সিটের জন্য আবেদন</span>
            <h2 id="apply" className="display mt-3 text-3xl font-bold text-ink">মেসে থাকতে চান?</h2>
            <p className="mt-2 text-muted">তারকা (*) চিহ্নিত ঘর পূরণ করলেই হবে। সিট খালি থাকলে মেস মনিটর ফোন করবেন।</p>
            <div className="mt-6"><ApplyForm /></div>
          </section>
        </div>
      </div>
    </main>
  );
}

export default function ContactPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ContactContent />
    </Suspense>
  );
}
