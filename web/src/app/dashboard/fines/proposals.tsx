"use client";

import { useState, useTransition } from "react";
import { Gavel } from "lucide-react";
import { imposeRuleFines } from "./actions";

export type Proposal = { periodId: string; memberId: string; name: string; rule: string; refDate: string; amount: number; reason: string };

const RULE_LABEL: Record<string, string> = {
  late_deposit_1: "দেরিতে জমা (১০ তারিখ)",
  late_deposit_2: "দেরিতে জমা (২০ তারিখ)",
  missed_cleaning: "টয়লেট পরিষ্কার মিস",
  missed_market: "বাজার মিস",
};

export function Proposals({ items, canAct }: { items: Proposal[]; canAct: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: boolean; error?: string; message?: string }>();
  const run = (list: Proposal[]) => start(async () => setMsg(await imposeRuleFines(list.map(({ periodId, memberId, rule, refDate }) => ({ periodId, memberId, rule, refDate })))));

  return (
    <div>
      <ul className="divide-y divide-line">
        {items.map((p) => (
          <li key={`${p.memberId}-${p.rule}-${p.refDate}`} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <span className="flex size-9 items-center justify-center rounded-lg bg-amber/10 text-amber"><Gavel className="size-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-navy">{p.name} <span className="font-normal text-muted">— {RULE_LABEL[p.rule] ?? p.rule}</span></span>
              <span className="block text-xs text-muted">{p.reason}</span>
            </span>
            <span className="font-bold tabular-nums text-danger">৳{p.amount}</span>
            {canAct && (
              <button type="button" disabled={pending} onClick={() => run([p])} className="btn-outline h-8 px-3 text-xs">জরিমানা দিন</button>
            )}
          </li>
        ))}
      </ul>
      {canAct && items.length > 1 && (
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3">
          <button type="button" disabled={pending} onClick={() => run(items)} className="btn-primary">
            {pending ? "দেওয়া হচ্ছে…" : `সব ${items.length} টি জরিমানা দিন`}
          </button>
          <span className="text-xs text-muted">প্রতিটি আলাদা করে দেখে নিশ্চিত করাই ভালো।</span>
        </div>
      )}
      {msg && (
        <p role={msg.error ? "alert" : "status"} className={`px-5 pb-3 text-sm ${msg.error ? "text-danger" : "text-emerald-600"}`}>{msg.error ?? msg.message}</p>
      )}
    </div>
  );
}
