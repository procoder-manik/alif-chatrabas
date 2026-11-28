"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { MailCheck, MailWarning, RefreshCw, Send } from "lucide-react";
import { ActionForm, Submit } from "@/components/forms";
import { PasswordInput } from "@/components/password-input";
import { Badge, Field } from "@/components/ui";
import { saveEmailConfig, sendTestEmail } from "./actions";

export type EmailStatus = {
  configured: boolean;
  key_hint: string | null;
  email_from: string | null;
  site_url: string | null;
  queued: number;
  sent_7d: number;
  failed_7d: number;
};
export type EmailLogRow = { id: string; created_at: string; to_email: string; kind: string; subject: string; state: string; attempts: number; error: string | null };

const STATE: Record<string, { label: string; tone: "ok" | "warn" | "due" | "ink" }> = {
  sent: { label: "পৌঁছেছে", tone: "ok" },
  sending: { label: "পাঠানো হচ্ছে", tone: "ink" },
  queued: { label: "অপেক্ষায়", tone: "ink" },
  retry: { label: "আবার চেষ্টা হবে", tone: "warn" },
  failed: { label: "পাঠানো যায়নি", tone: "due" },
};
const KIND: Record<string, string> = { welcome: "স্বাগতম", fine: "জরিমানা", due: "বকেয়া", test: "পরীক্ষা" };

/** Why Resend refused, in plain Bangla (the raw answer stays in the tooltip). */
function explain(err: string | null) {
  if (!err) return null;
  const e = err.toLowerCase();
  if (e.includes("domain") && e.includes("not verified")) return "ডোমেইন এখনো যাচাই হয়নি — Resend-এ DNS রেকর্ড বসান";
  if (e.includes("testing emails") || e.includes("own email")) return "ডোমেইন যাচাই না করলে শুধু নিজের ইমেইলে পাঠানো যায়";
  if (e.startsWith("401") || e.startsWith("403") || e.includes("api key")) return "API key ভুল বা বাতিল";
  if (e.startsWith("429")) return "একসঙ্গে বেশি ইমেইল — একটু পরে নিজেই আবার যাবে";
  if (e.startsWith("422")) return "ঠিকানা বা প্রেরক ঠিক নয়";
  return "সার্ভারে সমস্যা — নিজেই আবার চেষ্টা হবে";
}

export function EmailSettings({ status, log, myEmail }: { status: EmailStatus; log: EmailLogRow[]; myEmail: string }) {
  const router = useRouter();
  const [refreshing, start] = useTransition();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        {status.configured ? (
          <Badge tone="ok"><MailCheck className="mr-1 inline size-3.5" />চালু</Badge>
        ) : (
          <Badge tone="warn"><MailWarning className="mr-1 inline size-3.5" />এখনো চালু হয়নি</Badge>
        )}
        <span className="text-sm text-slate">
          অপেক্ষায় {status.queued}টি · গত ৭ দিনে পৌঁছেছে {status.sent_7d}টি{status.failed_7d ? ` · যায়নি ${status.failed_7d}টি` : ""}
        </span>
      </div>

      <ActionForm action={saveEmailConfig} keep className="grid gap-4 md:grid-cols-3">
        <Field label="Resend API key" hint={status.key_hint ? `বসানো আছে (${status.key_hint}) — বদলাতে চাইলে নতুনটা দিন` : "resend.com → API Keys → Create (Sending access)"}>
          <PasswordInput name="api_key" autoComplete="off" placeholder={status.key_hint ? "••••••••" : "re_..."} className="field" />
        </Field>
        <Field label="প্রেরক (From)" hint="যাচাই করা ডোমেইনের ঠিকানা হতে হবে">
          <input name="from" defaultValue={status.email_from ?? ""} placeholder="আলিফ ছাত্রাবাস <noreply@আপনার-ডোমেইন>" className="field" />
        </Field>
        <Field label="ওয়েবসাইটের ঠিকানা" hint="ইমেইলের বাটন এখানে নিয়ে যাবে">
          <input name="site_url" defaultValue={status.site_url ?? ""} placeholder="https://..." className="field" />
        </Field>
        <div className="md:col-span-3">
          <Submit>সংরক্ষণ করুন</Submit>
        </div>
      </ActionForm>

      <ActionForm action={sendTestEmail} keep className="flex flex-wrap items-end gap-3 border-t border-line pt-5">
        <Field label="টেস্ট ইমেইল পাঠান">
          <input name="to" type="email" required defaultValue={myEmail} className="field w-72 max-w-full" />
        </Field>
        <Submit pendingText="পাঠানো হচ্ছে…" className="btn-outline h-10"><Send className="size-4" /> পাঠান</Submit>
      </ActionForm>

      <div className="border-t border-line pt-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-navy">সাম্প্রতিক ইমেইল</p>
          <button type="button" onClick={() => start(() => router.refresh())} disabled={refreshing} className="btn-ghost h-8 text-xs">
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> হালনাগাদ
          </button>
        </div>
        {log.length === 0 ? (
          <p className="text-sm text-muted">এখনো কোনো ইমেইল যায়নি।</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {log.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                <Badge tone={STATE[r.state]?.tone ?? "ink"}>{STATE[r.state]?.label ?? r.state}</Badge>
                <span className="font-medium text-navy">{KIND[r.kind] ?? r.kind}</span>
                <span className="min-w-0 flex-1 truncate text-slate">{r.to_email}</span>
                <span className="text-xs text-muted">{new Date(r.created_at).toLocaleString("bn-BD", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                {r.error && r.state !== "sent" && (
                  <span title={r.error} className="basis-full text-xs text-danger">{explain(r.error)}{r.attempts > 1 ? ` (চেষ্টা ${r.attempts} বার)` : ""}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
