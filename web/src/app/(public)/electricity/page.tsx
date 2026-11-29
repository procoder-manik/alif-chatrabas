import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert, KeyRound, Smartphone, TicketCheck, Zap } from "lucide-react";

export const metadata: Metadata = {
  title: "বিদ্যুৎ বিল — প্রিপেইড মিটারে রিচার্জ",
  description: "নেসকো প্রিপেইড মিটারে বিকাশ দিয়ে রিচার্জ, টোকেন বসানো, ব্যালেন্স দেখা ও জরুরি ব্যালেন্সের কোড।",
};

const PAY_STEPS = [
  "বিকাশ অ্যাপ খুলে ‘Pay Bill’ চাপুন।",
  "‘Electricity’ থেকে ‘NESCO Prepaid’ বাছুন।",
  "মিটার নম্বর আর যোগাযোগের মোবাইল নম্বর দিন।",
  "টাকার পরিমাণ লিখে বিকাশ পিন দিন।",
  "কিছুক্ষণের মধ্যে SMS-এ টোকেন নম্বর আসবে। না এলে বিকাশ অ্যাপের ‘Receipt & Token’ অংশে টোকেন পাবেন।",
];

const CODES: { code: string; what: string }[] = [
  { code: "037", what: "বর্তমান ব্যালেন্স দেখা" },
  { code: "99999", what: "জরুরি ব্যালেন্স (ইমার্জেন্সি) চালু করা" },
  { code: "032", what: "জরুরি ব্যালেন্স কত আছে" },
  { code: "039", what: "জরুরি ব্যালেন্স কত খরচ হয়েছে" },
];

function Step({ icon: Icon, title, children }: { icon: typeof Zap; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[1.5rem] border border-white bg-white p-6 shadow-[var(--shadow-soft)]">
      <h2 className="flex items-center gap-2.5 text-lg font-bold text-navy">
        <span className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon className="size-5" /></span>
        {title}
      </h2>
      <div className="mt-3 leading-7 text-ink-soft">{children}</div>
    </section>
  );
}

export default function ElectricityPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <span className="tex tex-blue flex size-14 items-center justify-center rounded-2xl">
        <Zap className="size-7" />
      </span>
      <h1 className="display mt-5 text-3xl font-extrabold text-ink sm:text-4xl">প্রিপেইড মিটারে বিদ্যুৎ বিল দেবেন কীভাবে</h1>
      <p className="mt-2 text-ink-soft">নেসকো প্রিপেইড মিটারে রিচার্জ, টোকেন বসানো আর ব্যালেন্স দেখার নিয়ম।</p>

      <div className="mt-8 space-y-4">
        <Step icon={Smartphone} title="১. বিকাশে রিচার্জ">
          <ol className="list-decimal space-y-1.5 pl-5">
            {PAY_STEPS.map((s) => <li key={s}>{s}</li>)}
          </ol>
          <p className="mt-3 text-sm">
            নগদ, রকেট বা MeghnaPay অ্যাপ দিয়েও রিচার্জ করা যায়। MeghnaPay-তে সর্বনিম্ন ২০০ টাকা, চার্জ ১% (কমপক্ষে ৫, বড়জোর ২৫ টাকা)।
          </p>
        </Step>

        <Step icon={TicketCheck} title="২. টোকেন মিটারে বসানো">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>টোকেন সাধারণত ২০ অঙ্কের। মিটারের কী-প্যাডে পুরো নম্বর টাইপ করে <b>Enter</b> চাপুন।</li>
            <li>
              নতুন বিদ্যুৎ মূল্যের কারণে অনেক সময় <b>২২০ অঙ্কের</b> টোকেন আসে — প্রতি ২০ অঙ্ক পরপর কমা থাকে।
              প্রতিটি ২০ অঙ্কের অংশ আলাদা করে টাইপ করে প্রতিবার Enter চাপুন।
            </li>
            <li>মিটারে <b>Used</b> দেখালে টোকেনটি আগেই ঢুকে গেছে। ভুল দেখালে অঙ্কগুলো আবার মিলিয়ে টাইপ করুন।</li>
          </ul>
        </Step>

        <Step icon={KeyRound} title="৩. মিটারের কোড">
          <p>কী-প্যাডে কোড টাইপ করে <b>Enter</b> চাপুন:</p>
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line">
            {CODES.map((c) => (
              <li key={c.code} className="flex items-center gap-4 px-4 py-3">
                <span className="min-w-20 rounded-lg bg-navy px-3 py-1.5 text-center font-mono text-lg font-bold tracking-widest text-white">{c.code}</span>
                <span className="text-ink">{c.what}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">জরুরি ব্যালেন্স ধার হিসেবে আসে — পরের রিচার্জ থেকে কেটে নেওয়া হয়।</p>
        </Step>

        <section className="flex gap-3 rounded-[1.5rem] border border-amber/30 bg-amber/10 p-5 text-sm leading-6 text-amber-900">
          <CircleAlert className="mt-0.5 size-5 shrink-0" />
          <p>
            মিটারের কোম্পানি অনুযায়ী কোড আলাদা হতে পারে (কোথাও 037-এর বদলে 37)। কাজ না করলে মিটারের গায়ে লেখা নম্বরে বা নেসকো অফিসে যোগাযোগ করুন,
            অথবা <Link href="/contact" className="font-semibold underline underline-offset-4">মেস মনিটরকে</Link> জানান।
          </p>
        </section>
      </div>
    </main>
  );
}
