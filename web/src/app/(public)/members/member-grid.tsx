"use client";

import { useState } from "react";
import { CalendarDays, Droplet, GraduationCap, Home, Lock, Mail, Phone } from "lucide-react";
import { Modal } from "@/components/modal";
import { BrandIcon, SocialLinks, WHATSAPP_PATH } from "@/components/social-icons";
import { publicUrl, whatsappLink } from "@/lib/media";
import type { MemberCard } from "@/lib/data/public";

const ROLE_BN: Record<string, string> = {
  monitor: "মেস মনিটর",
  online_manager: "অনলাইন ম্যানেজার",
  dev_manager: "ডেভেলপমেন্ট ম্যানেজার",
  meal_manager: "মিল ম্যানেজার",
};
const TYPE_BN: Record<string, string> = { cook: "রাঁধুনি", staff: "কর্মী" };

/** Each member's popup gets one of the theme's textured colours. */
const TONES = ["tex-blue", "tex-indigo", "tex-green", "tex-cyan"];

export function roleLine(m: MemberCard) {
  if (m.type !== "boarder") return TYPE_BN[m.type] ?? "কর্মী";
  const parts = [...(m.isMealManager ? ["এই মাসের মিল ম্যানেজার"] : []), ...m.roles.filter((r) => r !== "meal_manager" || !m.isMealManager).map((r) => ROLE_BN[r] ?? r)];
  return parts.length ? parts.join(" · ") : m.status === "past" ? "প্রাক্তন সদস্য" : "সাধারণ সদস্য";
}

const joined = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("bn-BD-u-nu-latn", { month: "long", year: "numeric" });

function Photo({ m, className }: { m: MemberCard; className: string }) {
  const src = publicUrl("avatars", m.photo, 320);
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL, resized on upload
    <img src={src} alt={m.name} loading="lazy" className={`object-cover ${className}`} />
  ) : (
    <span aria-hidden className={`display flex items-center justify-center bg-gradient-to-br from-navy/10 to-emerald/10 font-bold text-navy/70 ${className}`}>
      {m.name.slice(0, 1)}
    </span>
  );
}

export function MemberGrid({ members, signedIn, muted = false }: { members: MemberCard[]; signedIn: boolean; muted?: boolean }) {
  const [open, setOpen] = useState<MemberCard | null>(null);
  return (
    <>
      <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {members.map((m) => {
          const lead = m.isMealManager || m.roles.length > 0;
          return (
            <li key={m.id} className={muted ? "opacity-75" : undefined}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => setOpen(m)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpen(m))}
                aria-label={`${m.name} — বিস্তারিত দেখুন`}
                className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-[1.5rem] border border-white bg-white text-left shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:border-navy/25 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-navy"
              >
                <div className="relative aspect-[4/5] overflow-hidden">
                  <Photo m={m} className="size-full text-6xl transition duration-500 group-hover:scale-[1.04]" />
                  {m.bloodGroup && (
                    <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-white/90 px-2 py-0.5 text-xs font-bold text-danger shadow-sm backdrop-blur">
                      <Droplet className="size-3" /> {m.bloodGroup}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3.5">
                  <p className="font-bold leading-tight text-ink">{m.name}</p>
                  <p className={`text-xs font-semibold ${lead ? "text-emerald-600" : "text-muted"}`}>{roleLine(m)}</p>
                  {(m.institution || m.education) && <p className="line-clamp-2 text-xs text-ink-soft">{m.institution ?? m.education}</p>}
                  <DueBadges m={m} />
                  <div className="mt-auto pt-2">
                    <SocialLinks socials={m.socials} stop />
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <Modal
        open={!!open}
        onClose={() => setOpen(null)}
        title={open?.name ?? ""}
        description={open ? roleLine(open) : undefined}
        width="max-w-xl"
        tone={open ? `tex ${TONES[Math.max(0, members.indexOf(open)) % TONES.length]}` : undefined}
        media={open ? <Photo m={open} className="size-20 shrink-0 rounded-2xl text-3xl ring-2 ring-white/50" /> : undefined}
      >
        {open && <MemberDetail m={open} signedIn={signedIn} />}
      </Modal>
    </>
  );
}

/** Members-only alerts: room rent due, toilet turns not done. */
function DueBadges({ m }: { m: MemberCard }) {
  if (!m.rentDue && !m.cleaningDue) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {m.rentDue && <span className="rounded-full bg-danger/10 px-2 py-0.5 text-[0.68rem] font-semibold text-danger">রুম ভাড়া বকেয়া</span>}
      {!!m.cleaningDue && <span className="rounded-full bg-danger/10 px-2 py-0.5 text-[0.68rem] font-semibold text-danger">টয়লেট পরিষ্কার বাকি{m.cleaningDue > 1 ? ` (${m.cleaningDue})` : ""}</span>}
    </span>
  );
}

function MemberDetail({ m, signedIn }: { m: MemberCard; signedIn: boolean }) {
  const rows: { icon: typeof Phone; label: string; value: React.ReactNode }[] = [];
  if (m.institution || m.education) rows.push({ icon: GraduationCap, label: "পড়াশোনা", value: <>{m.institution}{m.institution && m.education && <br />}{m.education && <span className="text-muted">{m.education}</span>}</> });
  if (m.phone) rows.push({ icon: Phone, label: "মোবাইল", value: <a href={`tel:${m.phone}`} className="font-semibold text-navy hover:underline">{m.phone}</a> });
  if (m.whatsapp)
    rows.push({
      icon: Phone,
      label: "হোয়াটসঅ্যাপ",
      value: (
        <a href={whatsappLink(m.whatsapp)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 hover:underline">
          <BrandIcon d={WHATSAPP_PATH} /> {m.whatsapp}
        </a>
      ),
    });
  if (m.email) rows.push({ icon: Mail, label: "ইমেইল", value: <a href={`mailto:${m.email}`} className="break-all text-navy hover:underline">{m.email}</a> });
  if (m.bloodGroup) rows.push({ icon: Droplet, label: "রক্তের গ্রুপ", value: <span className="font-bold text-danger">{m.bloodGroup}</span> });
  if (m.homeAddress) rows.push({ icon: Home, label: "বাড়ি", value: m.homeAddress });
  if (m.joinedOn) rows.push({ icon: CalendarDays, label: "মেসে আছেন", value: `${joined(m.joinedOn)} থেকে` });

  return (
    <div className="space-y-5">
      {(m.rentDue || !!m.cleaningDue) && (
        <div className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
          {m.rentDue && <p>• রুম ভাড়া বকেয়া আছে</p>}
          {!!m.cleaningDue && <p>• {m.cleaningDue}টি টয়লেট পরিষ্কারের পালা এখনো করা হয়নি</p>}
        </div>
      )}
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0 text-center sm:text-left">
          {m.bio ? <p className="text-sm leading-relaxed text-slate">{m.bio}</p> : <p className="text-sm text-muted">নিজের সম্পর্কে এখনো কিছু লেখেননি।</p>}
          <div className="mt-3 flex justify-center sm:justify-start">
            <SocialLinks socials={m.socials} size="md" />
          </div>
        </div>
      </div>
      {rows.length > 0 && (
        <dl className="divide-y divide-line rounded-xl border border-line">
          {rows.map((r) => (
            <div key={r.label} className="flex items-start gap-3 px-4 py-3 text-sm">
              <r.icon className="mt-0.5 size-4 shrink-0 text-muted" />
              <dt className="w-28 shrink-0 text-muted">{r.label}</dt>
              <dd className="min-w-0 flex-1">{r.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {!signedIn && !m.phone && (
        <p className="flex items-center gap-2 rounded-xl bg-canvas px-4 py-3 text-xs text-muted">
          <Lock className="size-4 shrink-0" /> মোবাইল, ঠিকানা ও রক্তের গ্রুপ শুধু মেসের সদস্যরা লগইন করে দেখতে পারেন।
        </p>
      )}
    </div>
  );
}
