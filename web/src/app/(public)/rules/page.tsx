import { Suspense } from "react";
import type { Metadata } from "next";
import { Gavel, ScrollText } from "lucide-react";
import { Loading } from "@/components/loading";
import { DemoBanner } from "@/components/site-header";
import { getPublicRules } from "@/lib/data/rules";

export const metadata: Metadata = { title: "মেসের নিয়মাবলী" };

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const bn = (n: number) => String(n).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);

async function RulesContent() {
  const { demo, rules } = await getPublicRules();
  return (
    <main>
      {demo && <DemoBanner />}
      <div className="mx-auto max-w-5xl px-4 py-12">
        <section className="tex tex-indigo rounded-[2rem] p-8 text-center sm:p-12">
          <ScrollText className="mx-auto size-10 text-white/85" />
          <p className="mt-4 text-white/85">বিসমিল্লাহির রাহমানির রাহিম · আসসালামু আলাইকুম</p>
          <h1 className="display mt-3 text-4xl font-extrabold sm:text-6xl">মেসের নিয়মাবলী</h1>
          <p className="mt-3 text-white/85">মেসে থাকা প্রত্যেকের জন্য প্রযোজ্য — {bn(rules.length)}টি নিয়ম।</p>
        </section>

        <ol className="mt-8 grid gap-4 md:grid-cols-2">
          {rules.map((r, i) => (
            <li key={r.id} className="flex gap-4 rounded-[1.5rem] border border-white bg-white p-5 shadow-[var(--shadow-soft)]">
              <span className="display flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#2563eb,#22d3ee)] text-lg font-bold text-white shadow-[0_6px_14px_-6px_rgb(37_99_235/0.8)]">
                {bn(i + 1)}
              </span>
              <p className="pt-1.5 leading-relaxed text-ink">{r.textBn}</p>
            </li>
          ))}
        </ol>

        <p className="mt-6 flex items-start gap-3 rounded-[1.5rem] bg-brand-50 p-5 text-sm text-slate">
          <Gavel className="mt-0.5 size-5 shrink-0 text-brand-600" />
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
