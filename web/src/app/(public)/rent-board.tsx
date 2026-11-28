import { CheckCircle2, Clock3, KeyRound, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

/**
 * Members-only: who has / hasn't paid this cycle's room rent (no amounts).
 * Renders nothing for visitors, and a single green line when everyone has paid.
 */
export async function RentBoard() {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return null;
  const { data } = await supabase.rpc("rent_board");
  const rows = data ?? [];
  if (!rows.length) return null;
  const due = rows.filter((r) => !r.is_paid);
  const paid = rows.filter((r) => r.is_paid);

  return (
    <section aria-labelledby="rent" className="mx-auto mt-20 max-w-7xl px-4">
      <div className="mb-6">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-600"><Lock className="size-3.5" /> শুধু সদস্যদের জন্য</p>
        <h2 id="rent" className="display mt-1 text-3xl font-extrabold text-ink sm:text-4xl">এ মাসের রুম ভাড়া</h2>
      </div>
      {due.length === 0 ? (
        <p className="tex tex-green flex items-center gap-3 rounded-[1.5rem] p-5 text-lg font-semibold">
          <CheckCircle2 className="size-6" /> সবার রুম ভাড়া পরিশোধ হয়েছে
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
          <div className="tex tex-indigo flex flex-col justify-between rounded-[1.5rem] p-6">
            <p className="flex items-center gap-2 text-white/85"><KeyRound className="size-5" /> ভাড়া বাকি</p>
            <p className="display mt-4 text-5xl font-bold">{due.length} জন</p>
            <p className="mt-2 text-sm text-white/80">{paid.length} জন দিয়েছেন · মেস মনিটরের কাছে জমা দিন</p>
          </div>
          <div className="rounded-[1.5rem] border border-white bg-white p-5 shadow-[var(--shadow-soft)]">
            <p className="flex items-center gap-2 text-sm font-semibold text-danger"><Clock3 className="size-4" /> যাঁদের বাকি</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {due.map((r) => <li key={r.full_name} className="rounded-full bg-danger/10 px-3 py-1.5 text-sm font-semibold text-danger">{r.full_name}</li>)}
            </ul>
            {paid.length > 0 && (
              <>
                <p className="mt-5 flex items-center gap-2 text-sm font-semibold text-emerald-600"><CheckCircle2 className="size-4" /> যাঁরা দিয়েছেন</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {paid.map((r) => <li key={r.full_name} className="rounded-full bg-emerald/10 px-3 py-1.5 text-sm font-medium text-emerald-600">{r.full_name}</li>)}
                </ul>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
