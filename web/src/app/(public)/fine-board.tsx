import { Gavel, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { taka } from "@/lib/format";

/** Members-only: this month's fines — who, how much and why. Nothing for visitors or when there are none. */
export async function FineBoard() {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return null;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
  const { data: period } = await supabase.from("billing_periods").select("id").lte("starts_on", today).gte("ends_on", today).maybeSingle();
  if (!period) return null;
  const { data } = await supabase
    .from("fines")
    .select("id, amount, reason, member:members!fines_member_id_fkey(full_name)")
    .eq("period_id", period.id)
    .is("voided_at", null)
    .order("fine_date", { ascending: false });
  const rows = data ?? [];
  if (!rows.length) return null;

  return (
    <section aria-labelledby="fines" className="mx-auto mt-20 max-w-7xl px-4">
      <div className="mb-6">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-600"><Lock className="size-3.5" /> শুধু সদস্যদের জন্য</p>
        <h2 id="fines" className="display mt-1 text-3xl font-extrabold text-ink sm:text-4xl">এ মাসের জরিমানা</h2>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((f) => (
          <li key={f.id} className="rounded-[1.25rem] border border-white bg-white p-4 shadow-[var(--shadow-soft)]">
            <p className="flex items-center justify-between gap-2">
              <span className="font-semibold text-ink">{(f.member as unknown as { full_name: string } | null)?.full_name}</span>
              <span className="flex items-center gap-1 rounded-full bg-danger/10 px-2.5 py-1 text-sm font-bold text-danger"><Gavel className="size-3.5" />{taka(Number(f.amount))}</span>
            </p>
            <p className="mt-1.5 text-sm text-ink-soft">{f.reason.replace(/^স্বয়ংক্রিয়: /, "")}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
