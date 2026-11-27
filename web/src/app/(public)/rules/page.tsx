import { Suspense } from "react";
import type { Metadata } from "next";
import { Loading } from "@/components/loading";
import { DemoBanner } from "@/components/site-header";
import { getRules } from "@/lib/data/rules";

export const metadata: Metadata = { title: "মেসের নিয়মাবলী" };

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const bn = (n: number) => String(n).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);

async function RulesContent() {
  const { demo, rules } = await getRules();
  return (
    <main>
      {demo && <DemoBanner />}
      <div className="mx-auto max-w-3xl px-4 py-12">
        <p className="text-center text-muted">বিসমিল্লাহির রাহমানির রাহিম</p>
        <p className="text-center text-muted">আসসালামু আলাইকুম</p>
        <h1 className="display mt-6 text-center text-6xl font-extrabold text-ink">মেসের নিয়মাবলী</h1>
        <p className="mt-3 text-center text-muted">
          মেসে থাকা প্রত্যেকের জন্য প্রযোজ্য।
        </p>

        <ol className="khata mt-10 rounded-card border border-rule py-[2.25rem]">
          {rules.map((r, i) => (
            <li key={r.id} className="grid grid-cols-[2.75rem_1fr] text-lg leading-[2.25rem]">
              <span aria-hidden className="pr-2 text-right font-semibold text-margin">
                {bn(i + 1)}.
              </span>
              <span className="pl-4 pr-5">
                {r.textBn}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-muted">
          জরিমানার নিয়মগুলো (বাজার, জমা, টয়লেট) সফটওয়্যারে নিজে থেকে হিসাব হয়; মিল ম্যানেজার নিশ্চিত করলে মাসের হিসাবে যোগ হয়।
        </p>
      </div>
    </main>
  );
}

export default function RulesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <RulesContent />
    </Suspense>
  );
}
