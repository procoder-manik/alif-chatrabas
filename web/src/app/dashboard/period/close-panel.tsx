import Link from "next/link";
import { CheckCircle2, FileText, Lock, LockOpen, TriangleAlert } from "lucide-react";
import { ActionForm, Submit } from "@/components/forms";
import { Badge, Card } from "@/components/ui";
import type { Period, Viewer } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";
import { closeMonth, reopenMonth } from "./actions";

/** Month closing: checklist, close, and (admin) reopen. Shown to managers and admins. */
export async function ClosePanel({ period, viewer, mealManagerId }: { period: Period; viewer: Viewer; mealManagerId: string | null }) {
  const supabase = await createClient();
  if (!supabase) return null;
  const isAdmin = viewer.roles.includes("admin");
  const canClose = isAdmin || (period.status === "open" && (viewer.roles.includes("monitor") || mealManagerId === viewer.memberId));
  if (!canClose && !viewer.roles.includes("monitor")) return null;

  const [{ data: checks }, { data: snaps }] = await Promise.all([
    supabase.rpc("period_close_checklist", { p_period: period.id }),
    supabase.from("period_snapshots").select("version, generated_at, reason, is_current").eq("period_id", period.id).order("version", { ascending: false }),
  ]);
  const warnings = (checks ?? []).filter((c) => Number(c.count) > 0);
  const versions = snaps ?? [];

  return (
    <Card
      title="মাস বন্ধ"
      description="বন্ধ করলে প্রত্যেকের হিসাব ও ইনভয়েস জমা হয়ে যায়; এরপর ম্যানেজার আর বদলাতে পারেন না"
      action={
        <Badge tone={period.status === "closed" ? "ok" : period.status === "reopened" ? "warn" : "ink"}>
          {period.status === "closed" ? <><Lock className="size-3" /> বন্ধ হয়েছে</> : period.status === "reopened" ? <><LockOpen className="size-3" /> সংশোধনের জন্য খোলা</> : "চলমান"}
        </Badge>
      }
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <p className="text-sm font-semibold text-navy">বন্ধ করার আগে দেখে নিন</p>
          {(checks ?? []).map((c) => {
            const n = Number(c.count);
            return (
              <p key={c.code} className={`flex items-center gap-2 text-sm ${n ? "text-amber-700" : "text-emerald-600"}`}>
                {n ? <TriangleAlert className="size-4" /> : <CheckCircle2 className="size-4" />}
                {c.message_bn}: <span className="font-semibold">{n}</span>
              </p>
            );
          })}
          {versions.length > 0 && (
            <div className="pt-2">
              <p className="text-sm font-semibold text-navy">সংস্করণ</p>
              <ul className="mt-1 space-y-1 text-sm text-slate">
                {versions.map((v) => (
                  <li key={v.version}>
                    v{v.version} — {new Date(v.generated_at).toLocaleString("bn-BD-u-nu-latn", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" })}
                    {v.is_current && <Badge tone="ok">বর্তমান</Badge>} {v.reason && <span className="text-muted">({v.reason})</span>}
                  </li>
                ))}
              </ul>
              <Link href={`/dashboard/invoices?m=${period.startsOn.slice(0, 7)}`} className="btn-ghost -ml-3 mt-1"><FileText className="size-4" /> ইনভয়েস দেখুন</Link>
            </div>
          )}
        </div>

        <div className="space-y-4">
          {period.status !== "closed" && canClose && (
            <ActionForm action={closeMonth} className="space-y-3 rounded-xl border border-line p-4">
              <input type="hidden" name="period_id" value={period.id} />
              {warnings.length > 0 && <p className="text-sm text-amber-700">উপরের সতর্কবার্তা থাকা অবস্থাতেও বন্ধ করা যাবে, তবে আগে ঠিক করে নেওয়াই ভালো।</p>}
              <label className="block text-sm">
                {period.status === "reopened" ? "সংশোধনের কারণ (বাধ্যতামূলক)" : "মন্তব্য (ঐচ্ছিক)"}
                <input name="reason" required={period.status === "reopened"} className="field mt-1" />
              </label>
              <Submit pendingText="বন্ধ হচ্ছে…"><Lock className="size-4" /> মাস বন্ধ করুন</Submit>
            </ActionForm>
          )}
          {period.status === "closed" && isAdmin && (
            <ActionForm action={reopenMonth} className="space-y-3 rounded-xl border border-amber/40 bg-amber/5 p-4">
              <input type="hidden" name="period_id" value={period.id} />
              <p className="text-sm text-amber-800">শুধু ভুল সংশোধনের জন্য খুলুন। আবার বন্ধ করলে নতুন ইনভয়েস সংস্করণ হবে; আগেরগুলো থেকে যাবে।</p>
              <label className="block text-sm">
                কেন আবার খুলছেন?
                <input name="reason" required minLength={5} className="field mt-1" />
              </label>
              <Submit className="btn-outline" pendingText="খোলা হচ্ছে…"><LockOpen className="size-4" /> মাস আবার খুলুন</Submit>
            </ActionForm>
          )}
          {period.status === "closed" && !isAdmin && <p className="text-sm text-muted">মাসটি বন্ধ হয়েছে। সংশোধন লাগলে অ্যাডমিনকে জানান।</p>}
        </div>
      </div>
    </Card>
  );
}
