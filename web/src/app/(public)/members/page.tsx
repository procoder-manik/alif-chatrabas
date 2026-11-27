import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Loading } from "@/components/loading";
import { DemoBanner } from "@/components/site-header";
import { getMemberCards } from "@/lib/data/public";
import { MemberGrid } from "./member-grid";

export const metadata: Metadata = { title: "সদস্য" };

async function MembersPageContent() {
  const { demo, signedIn, members } = await getMemberCards();
  const active = members.filter((m) => m.status === "active" && m.type === "boarder");
  const managers = active.filter((m) => m.isMealManager || m.roles.length > 0);
  const others = active.filter((m) => !managers.includes(m));
  const staff = members.filter((m) => m.status === "active" && m.type !== "boarder");
  const past = members.filter((m) => m.status === "past" && m.type === "boarder");

  return (
    <main>
      {demo && <DemoBanner />}
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="display text-5xl font-extrabold text-ink sm:text-6xl">সদস্য</h1>
            <p className="mt-3 text-lg text-muted">{active.length} জন এখন মেসে আছেন। কার্ডে ক্লিক করলে বিস্তারিত দেখাবে।</p>
          </div>
          {!signedIn && !demo && (
            <Link href="/login?next=/dashboard/profile" className="btn-outline">নিজের প্রোফাইল সাজান</Link>
          )}
          {signedIn && (
            <Link href="/dashboard/profile" className="btn-outline">আমার প্রোফাইল সম্পাদনা</Link>
          )}
        </div>

        {managers.length > 0 && <Group title="দায়িত্বে আছেন"><MemberGrid members={managers} signedIn={signedIn} /></Group>}
        <Group title="সাধারণ সদস্য"><MemberGrid members={others} signedIn={signedIn} /></Group>
        {staff.length > 0 && <Group title="রান্নাঘর"><MemberGrid members={staff} signedIn={signedIn} /></Group>}
        {past.length > 0 && <Group title="প্রাক্তন সদস্য"><MemberGrid members={past} signedIn={signedIn} muted /></Group>}
      </div>
    </main>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="display border-b-2 border-ink/80 pb-2 text-3xl font-bold text-ink">{title}</h2>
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
