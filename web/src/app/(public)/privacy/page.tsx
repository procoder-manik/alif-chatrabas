import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export const metadata: Metadata = { title: "গোপনীয়তা নীতি" };

const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: "কী তথ্য রাখা হয়",
    body: "নাম, ইমেইল, মোবাইল নম্বর, প্রোফাইল ছবি, রুম, আর মেসের হিসাব — মিল, বাজার, জমা, জরিমানা ও রুম ভাড়া। গুগল বা ফেসবুক দিয়ে লগইন করলে শুধু আপনার নাম, ইমেইল ও প্রোফাইল ছবি নেওয়া হয়; পাসওয়ার্ড বা বন্ধু-তালিকা কখনো নেওয়া হয় না।",
  },
  {
    title: "কেন রাখা হয়",
    body: "শুধু মেসের হিসাব চালানোর জন্য: কে কত মিল খেলেন, কে কত টাকা জমা দিলেন, মাস শেষে কে কত পাবেন বা দেবেন। জরিমানা, বকেয়া বা অ্যাকাউন্ট চালু হলে ইমেইলে জানানো হয়।",
  },
  {
    title: "কে দেখতে পান",
    body: "সদস্যদের তালিকা ও হিসাব শুধু লগইন করা সদস্যরা দেখেন। জাতীয় পরিচয়পত্রের ছবি শুধু সদস্য নিজে ও অ্যাডমিন দেখতে পান। বাইরের কাউকে কোনো তথ্য দেওয়া বা বিক্রি করা হয় না।",
  },
  {
    title: "কোথায় থাকে",
    body: "তথ্য নিরাপদ ক্লাউড ডাটাবেসে (Supabase) থাকে; প্রতিটি সদস্য কেবল নিজের অনুমতির তথ্যই দেখতে পান। ইমেইল পাঠানো হয় Resend দিয়ে।",
  },
  {
    title: "তথ্য মুছে ফেলতে চাইলে",
    body: (
      <>
        মেস মনিটরকে ফোনে বা <Link href="/contact" className="font-semibold text-brand-600 underline underline-offset-4">যোগাযোগ পাতা</Link> থেকে জানান।
        আপনার লগইন অ্যাকাউন্ট, ছবি ও ব্যক্তিগত তথ্য ৭ দিনের মধ্যে মুছে দেওয়া হবে। তবে মেসের পুরোনো হিসাবের খাতায় (যেমন কোন মাসে কত টাকা জমা) শুধু নামটুকু থেকে যায়, কারণ অন্য সদস্যদের হিসাব এর ওপর নির্ভর করে।
        ফেসবুক দিয়ে লগইন করে থাকলে ফেসবুকের Settings → Apps and Websites থেকেও এই অ্যাপের অনুমতি সরিয়ে দিতে পারেন।
      </>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <span className="tex tex-blue flex size-14 items-center justify-center rounded-2xl">
        <ShieldCheck className="size-7" />
      </span>
      <h1 className="display mt-5 text-3xl font-extrabold text-ink sm:text-4xl">গোপনীয়তা নীতি</h1>
      <p className="mt-2 text-ink-soft">আলিফ ছাত্রাবাসের ওয়েবসাইট ও অ্যাপ আপনার তথ্য কীভাবে রাখে ও ব্যবহার করে।</p>
      <div className="mt-8 space-y-4">
        {SECTIONS.map((s) => (
          <section key={s.title} className="rounded-[1.5rem] border border-white bg-white p-6 shadow-[var(--shadow-soft)]">
            <h2 className="text-lg font-bold text-navy">{s.title}</h2>
            <p className="mt-2 leading-7 text-ink-soft">{s.body}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
