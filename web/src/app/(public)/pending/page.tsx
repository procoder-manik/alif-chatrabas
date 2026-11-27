import { signOut } from "../login/actions";

export default function PendingPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-20">
      <h1 className="display text-5xl font-bold text-ink">অনুমোদনের অপেক্ষায়</h1>
      <p className="mt-5 text-lg leading-relaxed">
        আপনি লগইন করেছেন, কিন্তু এই ইমেইলটি এখনো কোনো সদস্যের প্রোফাইলের সঙ্গে যুক্ত নয়। মেসের Admin বা মনিটরকে আপনার
        ইমেইল জানান — তিনি যুক্ত করে দিলে আবার লগইন করুন।
      </p>
      <form action={signOut} className="mt-8">
        <button className="btn-outline">লগআউট</button>
      </form>
    </main>
  );
}
