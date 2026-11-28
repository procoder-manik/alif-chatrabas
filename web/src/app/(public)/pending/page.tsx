import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Clock, UserCheck } from "lucide-react";
import { ActionForm, Submit } from "@/components/forms";
import { Loading } from "@/components/loading";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../login/actions";
import { ROLE_CHOICES } from "@/lib/roles";
import { requestLink } from "./actions";

export const metadata: Metadata = { title: "প্রোফাইল যুক্ত করুন" };

async function PendingContent() {
  const supabase = await createClient();
  if (!supabase) redirect("/login");
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const { data: linked } = await supabase.rpc("link_member_by_email");
  if (linked) redirect("/dashboard");

  const [{ data: options }, { data: requests }] = await Promise.all([
    supabase.rpc("unlinked_members"),
    supabase
      .from("member_link_requests")
      .select("id, status, created_at, members!member_link_requests_member_id_fkey(full_name)")
      .order("created_at", { ascending: false })
      .limit(1),
  ]);
  const last = requests?.[0];
  const lastName = (last?.members as unknown as { full_name: string } | null)?.full_name;
  const waiting = last?.status === "pending";

  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <h1 className="display text-4xl font-bold text-ink sm:text-5xl">প্রোফাইল যুক্ত করুন</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-soft">
        আপনি <span className="font-semibold">{auth.user.email}</span> দিয়ে লগইন করেছেন। মেসের সদস্য তালিকা থেকে নিজের নাম বেছে নিন — অ্যাডমিন অনুমোদন দিলেই
        আপনার নিজের প্রোফাইল ও হিসাব খুলে যাবে।
      </p>

      {waiting ? (
        <div className="mt-8 flex gap-4 rounded-2xl border border-amber/30 bg-amber/10 p-5">
          <Clock className="size-6 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold text-amber-800">অনুমোদনের অপেক্ষায়</p>
            <p className="mt-1 text-sm text-amber-800">
              আপনি নিজেকে <b>{lastName}</b> হিসেবে দেখিয়েছেন। অ্যাডমিন অনুমোদন দিলে এই পাতা আবার খুলুন বা লগইন করুন।
            </p>
          </div>
        </div>
      ) : (
        last?.status === "rejected" && (
          <p className="mt-8 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
            আগের অনুরোধটি ({lastName}) গ্রহণ করা হয়নি। ঠিক নাম বেছে আবার পাঠান, বা অ্যাডমিনের সঙ্গে কথা বলুন।
          </p>
        )
      )}

      <section className="mt-8 rounded-[1.75rem] border border-white bg-white p-6 shadow-[var(--shadow-soft)]">
        <h2 className="flex items-center gap-2 text-lg font-bold text-ink"><UserCheck className="size-5" /> {waiting ? "নাম বদলাতে চান?" : "আমি কে?"}</h2>
        {options?.length ? (
          <ActionForm action={requestLink} className="mt-4 space-y-4">
            <label className="block">
              <span className="text-sm font-medium">আপনার নাম</span>
              <select name="member_id" required defaultValue="" className="field mt-1.5">
                <option value="" disabled>তালিকা থেকে বেছে নিন</option>
                {options.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium">মেসে আপনার দায়িত্ব</span>
              <select name="requested_role" defaultValue={String(auth.user.user_metadata?.requested_role ?? "")} className="field mt-1.5">
                {ROLE_CHOICES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
              <span className="mt-1 block text-xs text-muted">দায়িত্ব বেছে নিলে অ্যাডমিন আলাদা করে অনুমোদন দেবেন।</span>
            </label>
            <label className="block">
              <span className="text-sm font-medium">অ্যাডমিনের জন্য বার্তা (ঐচ্ছিক)</span>
              <input name="note" maxLength={200} className="field mt-1.5" placeholder="যেমন: রুম ৩, নভেম্বর থেকে আছি" />
            </label>
            <Submit pendingText="পাঠানো হচ্ছে…">অনুরোধ পাঠান</Submit>
          </ActionForm>
        ) : (
          <p className="mt-3 text-sm text-muted">যুক্ত করার মতো কোনো প্রোফাইল বাকি নেই। নতুন সদস্য হলে অ্যাডমিনকে বলুন আপনার নাম তালিকায় যোগ করতে।</p>
        )}
      </section>

      <form action={signOut} className="mt-8">
        <Submit className="btn-outline" pendingText="বের হচ্ছেন…">লগআউট</Submit>
      </form>
    </main>
  );
}

export default function PendingPage() {
  return (
    <Suspense fallback={<Loading />}>
      <PendingContent />
    </Suspense>
  );
}
