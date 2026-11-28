import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChefHat, Crown, Home, MapPin, Phone, UserRound } from "lucide-react";
import { Loading } from "@/components/loading";
import { DemoBanner } from "@/components/site-header";
import { getLeaders, getMemberCards, getMessContacts, type Leader, type MessContact } from "@/lib/data/public";
import { dateBn } from "@/lib/format";
import { publicUrl } from "@/lib/media";
import { MemberGrid } from "./member-grid";

export const metadata: Metadata = { title: "সদস্য" };

const LEAD_ORDER: { role: string; label: string; tex: string }[] = [
  { role: "monitor", label: "মেস মনিটর", tex: "tex-blue" },
  { role: "online_manager", label: "অনলাইন ম্যানেজার", tex: "tex-indigo" },
  { role: "meal_manager", label: "মিল ম্যানেজার (এই মাস)", tex: "tex-cyan" },
  { role: "dev_manager", label: "উন্নয়ন ম্যানেজার", tex: "tex-green" },
];

async function MembersPageContent() {
  const [{ demo, signedIn, members }, leaders, contacts] = await Promise.all([getMemberCards(), getLeaders(), getMessContacts()]);
  const active = members.filter((m) => m.status === "active" && m.type === "boarder");
  const staff = members.filter((m) => m.status === "active" && m.type !== "boarder");
  const past = members.filter((m) => m.status === "past" && m.type === "boarder");
  const leadCards = LEAD_ORDER.map((l) => ({ ...l, who: leaders.find((x) => x.role === l.role) })).filter((l) => l.who || l.role !== "online_manager");

  return (
    <main>
      {demo && <DemoBanner />}
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-brand-600">আমরা</p>
            <h1 className="display mt-1 text-4xl font-extrabold text-ink sm:text-5xl">সদস্য</h1>
            <p className="mt-3 text-lg text-ink-soft">{active.length} জন এখন মেসে আছেন। কার্ডে ক্লিক করলে বিস্তারিত দেখাবে।</p>
          </div>
          <Link href={signedIn ? "/dashboard/profile" : "/login?next=/dashboard/profile"} className="btn-outline">
            <UserRound className="size-4" /> {signedIn ? "আমার প্রোফাইল সম্পাদনা" : "নিজের প্রোফাইল সাজান"}
          </Link>
        </div>

        <section aria-labelledby="leaders" className="mt-10">
          <h2 id="leaders" className="display text-2xl font-bold text-ink">দায়িত্বে আছেন</h2>
          <ul className={`mt-5 grid grid-cols-2 gap-3 sm:gap-4 ${leadCards.length > 3 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
            {leadCards.map((l) => <LeaderCard key={l.role} label={l.label} tex={l.tex} who={l.who} />)}
          </ul>
        </section>

        <Group title="সাধারণ সদস্য" count={active.length}><MemberGrid members={active} signedIn={signedIn} /></Group>

        <section aria-labelledby="house" className="mt-14">
          <h2 id="house" className="display text-2xl font-bold text-ink">মেস মালিক ও খালা</h2>
          <p className="mt-1 text-ink-soft">বাড়ি, ভাড়া বা রান্না নিয়ে যাঁদের সঙ্গে কথা বলতে হয়।</p>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <ContactCard kind="owner" contact={contacts.find((c) => c.kind === "owner")} />
            <ContactCard kind="khala" contact={contacts.find((c) => c.kind === "khala")} fallbackName={staff[0]?.name} />
            {contacts.filter((c) => c.kind === "other").map((c) => <ContactCard key={c.id} kind="other" contact={c} />)}
          </div>
        </section>

        {past.length > 0 && <Group title="প্রাক্তন সদস্য" count={past.length}><MemberGrid members={past} signedIn={signedIn} muted /></Group>}
      </div>
    </main>
  );
}

function LeaderCard({ label, tex, who }: { label: string; tex: string; who?: Leader }) {
  const src = publicUrl("avatars", who?.photo);
  return (
    <li className={`tex ${tex} rounded-[1.5rem] p-4 sm:rounded-[1.75rem] sm:p-5`}>
      <p className="flex items-start justify-between gap-1 text-xs font-medium text-white/90 sm:text-sm">{label} <Crown className="size-4 shrink-0 text-white/80" /></p>
      <div className="mt-4 flex flex-col items-start gap-2 sm:mt-5 sm:flex-row sm:items-center sm:gap-4">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL
          <img src={src} alt="" className="size-12 rounded-2xl object-cover ring-2 ring-white/50 sm:size-16" />
        ) : (
          <span className="display flex size-12 items-center justify-center rounded-2xl bg-white/20 text-xl font-bold ring-2 ring-white/40 sm:size-16 sm:text-2xl">{who?.name.slice(0, 1) ?? "?"}</span>
        )}
        <div>
          <p className="display text-lg font-bold sm:text-2xl">{who?.name ?? "ঠিক হয়নি"}</p>
          {who && <p className="text-xs text-white/80">{dateBn(who.since)} থেকে</p>}
        </div>
      </div>
    </li>
  );
}

function ContactCard({ kind, contact, fallbackName }: { kind: MessContact["kind"]; contact?: MessContact; fallbackName?: string }) {
  const Icon = kind === "owner" ? Home : kind === "khala" ? ChefHat : UserRound;
  const heading = contact?.title ?? (kind === "owner" ? "মেস মালিক" : kind === "khala" ? "রাঁধুনি (খালা)" : "যোগাযোগ");
  const src = publicUrl("gallery", contact?.photo);
  const name = contact?.name ?? fallbackName;
  return (
    <article className="flex gap-5 rounded-[1.75rem] border border-white bg-white p-5 shadow-[var(--shadow-soft)]">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL
        <img src={src} alt="" className="size-24 shrink-0 rounded-2xl object-cover" />
      ) : (
        <span className={`tex ${kind === "owner" ? "tex-indigo" : "tex-green"} flex size-24 shrink-0 items-center justify-center rounded-2xl`}><Icon className="size-9" /></span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-brand-600">{heading}</p>
        <p className="display mt-0.5 text-2xl font-bold text-ink">{name ?? "তথ্য দেওয়া হয়নি"}</p>
        <ul className="mt-3 space-y-1.5 text-sm text-ink-soft">
          {contact?.phone && <li className="flex items-center gap-2"><Phone className="size-4 text-muted" /><a href={`tel:${contact.phone}`} className="font-semibold text-ink hover:underline">{contact.phone}</a></li>}
          {contact?.address && <li className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-muted" />{contact.address}</li>}
          {contact?.since && <li className="text-muted">{dateBn(contact.since)} {contact.since.slice(0, 4)} থেকে</li>}
        </ul>
        {contact?.note && <p className="mt-3 rounded-xl bg-canvas px-3 py-2 text-sm text-slate">{contact.note}</p>}
        {!contact && <p className="mt-2 text-sm text-muted">অ্যাডমিন বা মেস মনিটর ড্যাশবোর্ডের ‘সদস্য’ পাতা থেকে তথ্য যোগ করবেন।</p>}
      </div>
    </article>
  );
}

function Group({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="mt-14">
      <h2 className="display flex items-center gap-3 text-2xl font-bold text-ink">
        {title} <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-sm font-semibold text-brand-600">{count}</span>
      </h2>
      {children}
    </section>
  );
}

export default function MembersPage() {
  return (
    <Suspense fallback={<Loading />}>
      <MembersPageContent />
    </Suspense>
  );
}
