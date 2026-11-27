import { Suspense } from "react";
import { Loading } from "@/components/loading";
import type { Metadata } from "next";
import { DemoBanner } from "@/components/site-header";
import { getMemberCards, type MemberCard } from "@/lib/data/public";

export const metadata: Metadata = { title: "সদস্য" };
const ROLE_BN: Record<string, string> = {
  monitor: "মেস মনিটর",
  online_manager: "অনলাইন ম্যানেজার",
  dev_manager: "ডেভেলপমেন্ট ম্যানেজার",
};

async function MembersPageContent() {
  const { demo, members } = await getMemberCards();
  const active = members.filter((m) => m.status === "active" && m.type === "boarder");
  const managers = active.filter((m) => m.isMealManager || m.roles.length > 0);
  const staff = members.filter((m) => m.type === "cook" || m.type === "staff");
  const past = members.filter((m) => m.status === "past" && m.type === "boarder");

  return (
    <main>
      {demo && <DemoBanner />}
      <div className="mx-auto max-w-6xl px-4 py-12">
        <h1 className="display text-6xl font-extrabold text-ink">সদস্য</h1>
        <p className="mt-3 text-lg text-muted">{active.length} জন এখন মেসে আছেন।</p>

        {managers.length > 0 && (
          <Group title="দায়িত্বে আছেন">
            {managers.map((m) => (
              <Card key={m.id} m={m} badge={m.isMealManager ? "এই মাসের মিল ম্যানেজার" : m.roles.map((r) => ROLE_BN[r] ?? r).join(", ")} />
            ))}
          </Group>
        )}
        <Group title="সাধারণ সদস্য">
          {active.filter((m) => !managers.includes(m)).map((m) => (
            <Card key={m.id} m={m} />
          ))}
        </Group>
        {staff.length > 0 && (
          <Group title="রান্নাঘর">
            {staff.map((m) => (
              <Card key={m.id} m={m} />
            ))}
          </Group>
        )}
        {past.length > 0 && (
          <Group title="প্রাক্তন সদস্য">
            {past.map((m) => (
              <Card key={m.id} m={m} muted />
            ))}
          </Group>
        )}
      </div>
    </main>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="display border-b-2 border-ink/80 pb-2 text-3xl font-bold text-ink">
        {title}
      </h2>
      <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">{children}</ul>
    </section>
  );
}

function Card({ m, badge, muted }: { m: MemberCard; badge?: string; muted?: boolean }) {
  return (
    <li className={muted ? "opacity-70" : undefined}>
      <div
        aria-hidden
        className="display flex aspect-square w-full items-center justify-center rounded-card border border-rule bg-sheet text-5xl font-bold text-ink-soft"
      >
        {m.name.slice(0, 1)}
      </div>
      <p className="mt-2 font-semibold">{m.name}</p>
      {badge && <p className="text-sm text-margin">{badge}</p>}
      {(m.institution || m.education) && <p className="text-sm text-muted">{m.institution ?? m.education}</p>}
    </li>
  );
}

export default function MembersPage() {
  return (
    <Suspense fallback={<Loading />}>
      <MembersPageContent />
    </Suspense>
  );
}
