import { Suspense } from "react";
import type { Metadata } from "next";
import { ClipboardCheck, MapPin, MessageCircle, Navigation, Phone, PhoneCall, Users } from "lucide-react";
import { Loading } from "@/components/loading";
import { getLeaders, getMessContacts } from "@/lib/data/public";
import { publicUrl } from "@/lib/media";
import { ApplyForm } from "./apply-form";

export const metadata: Metadata = { title: "যোগাযোগ" };

const MAP = "https://www.google.com/maps/search/?api=1&query=Mirzapur%2C+Dinajpur";
const ROLE_BN: Record<string, string> = { monitor: "মেস মনিটর", meal_manager: "মিল ম্যানেজার", dev_manager: "উন্নয়ন ম্যানেজার", online_manager: "অনলাইন ম্যানেজার" };
const STEPS = [
  { icon: ClipboardCheck, title: "আবেদন করুন", text: "নিচের ফর্মে নাম ও মোবাইল দিন" },
  { icon: PhoneCall, title: "ফোন পাবেন", text: "সিট খালি থাকলে মেস মনিটর ফোন করবেন" },
  { icon: Users, title: "মেসে আসুন", text: "রুম দেখে, নিয়ম জেনে যোগ দিন" },
];

async function ContactContent() {
  const [leaders, contacts] = await Promise.all([getLeaders(), getMessContacts()]);
  const owner = contacts.find((c) => c.kind === "owner");
  const people = ["monitor", "meal_manager", "dev_manager"].map((r) => leaders.find((l) => l.role === r)).filter(Boolean);

  return (
    <main className="mx-auto max-w-7xl px-4 py-12">
      <p className="text-sm font-semibold text-brand-600">যোগাযোগ</p>
      <h1 className="display mt-1 text-4xl font-extrabold text-ink sm:text-5xl">চলুন কথা বলি</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-soft">মেসে সিট, ভাড়া বা অন্য যেকোনো বিষয়ে জানতে চাইলে আবেদন করুন বা দায়িত্বে থাকা কারও সঙ্গে যোগাযোগ করুন।</p>

      <ol className="mt-8 grid gap-4 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex items-center gap-4 rounded-[1.5rem] border border-white bg-white p-5 shadow-[var(--shadow-soft)]">
            <span className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#2563eb,#22d3ee)] text-white">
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

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.35fr]">
        <div className="space-y-6">
          <section className="tex tex-blue rounded-[2rem] p-7">
            <p className="flex items-center gap-2 text-sm font-medium text-white/85"><MapPin className="size-4" /> ঠিকানা</p>
            <address className="display mt-4 text-3xl font-bold not-italic leading-snug">আলিফ ছাত্রাবাস<br />মির্জাপুর, দিনাজপুর</address>
            {owner?.address && <p className="mt-2 text-white/85">{owner.address}</p>}
            <div className="mt-6 flex flex-wrap gap-2">
              <a href={MAP} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-brand-600 hover:bg-brand-50">
                <Navigation className="size-4" /> ম্যাপে দেখুন
              </a>
            </div>
          </section>

          <section className="rounded-[2rem] border border-white bg-white p-6 shadow-[var(--shadow-soft)]">
            <h2 className="display text-xl font-bold text-ink">যাঁদের সঙ্গে কথা বলবেন</h2>
            <ul className="mt-4 space-y-3">
              {people.map((p) => {
                const src = publicUrl("avatars", p!.photo);
                return (
                  <li key={p!.role} className="flex items-center gap-3 rounded-2xl bg-canvas p-3">
                    {src ? (
                      // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL
                      <img src={src} alt="" className="size-12 rounded-xl object-cover" />
                    ) : (
                      <span className="display flex size-12 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#2563eb,#22d3ee)] text-lg font-bold text-white">{p!.name.slice(0, 1)}</span>
                    )}
                    <span className="flex-1">
                      <span className="block font-semibold text-ink">{p!.name}</span>
                      <span className="block text-xs text-muted">{ROLE_BN[p!.role]}</span>
                    </span>
                    <MessageCircle className="size-5 text-brand" />
                  </li>
                );
              })}
              {owner && (
                <li className="flex items-center gap-3 rounded-2xl bg-canvas p-3">
                  <span className="flex size-12 items-center justify-center rounded-xl bg-navy text-white"><Phone className="size-5" /></span>
                  <span className="flex-1">
                    <span className="block font-semibold text-ink">{owner.name}</span>
                    <span className="block text-xs text-muted">{owner.title ?? "মেস মালিক"}</span>
                  </span>
                  {owner.phone && <a href={`tel:${owner.phone}`} className="btn-outline h-9 px-3 text-sm">{owner.phone}</a>}
                </li>
              )}
              {!people.length && !owner && <li className="text-sm text-muted">তথ্য শিগগিরই যোগ হবে।</li>}
            </ul>
          </section>
        </div>

        <section aria-labelledby="apply" className="rounded-[2rem] border border-white bg-white p-6 shadow-[var(--shadow-soft)] sm:p-8">
          <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-600">সিটের জন্য আবেদন</span>
          <h2 id="apply" className="display mt-3 text-3xl font-bold text-ink">মেসে থাকতে চান?</h2>
          <p className="mt-2 text-muted">তারকা (*) চিহ্নিত ঘর পূরণ করলেই হবে। সিট খালি থাকলে মেস মনিটর ফোন করবেন।</p>
          <div className="mt-6"><ApplyForm /></div>
        </section>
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
