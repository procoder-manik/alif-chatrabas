"use client";

import { useActionState, useState, useTransition } from "react";
import type { MessRule } from "@/lib/data/rules";
import { moveRule, saveRule, setRuleActive, type RuleState } from "./actions";

export function RuleEditor({ rules }: { rules: MessRule[] }) {
  const [message, setMessage] = useState<RuleState>({});
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<RuleState>) => start(async () => setMessage(await fn()));

  return (
    <div className="space-y-6">
      <ol className="divide-y divide-rule rounded-card border border-rule bg-sheet">
        {rules.map((r, i) => (
          <li key={r.id} className={`grid gap-3 p-4 sm:grid-cols-[2rem_1fr_auto] ${r.active ? "" : "opacity-60"}`}>
            <span className="font-semibold text-margin">{i + 1}.</span>
            <RuleForm rule={r} />
            <div className="flex flex-wrap items-start gap-2 text-sm">
              <button type="button" disabled={pending || i === 0} onClick={() => run(() => moveRule(r.id, "up"))} className="btn-outline px-3 py-1" aria-label={`নিয়ম ${i + 1} উপরে নিন`}>
                উপরে
              </button>
              <button type="button" disabled={pending || i === rules.length - 1} onClick={() => run(() => moveRule(r.id, "down"))} className="btn-outline px-3 py-1" aria-label={`নিয়ম ${i + 1} নিচে নিন`}>
                নিচে
              </button>
              <button type="button" disabled={pending} onClick={() => run(() => setRuleActive(r.id, !r.active))} className="btn-outline px-3 py-1">
                {r.active ? "লুকান" : "দেখান"}
              </button>
            </div>
          </li>
        ))}
      </ol>
      {message.error && <p role="alert" className="text-due">{message.error}</p>}

      <section className="rounded-card border border-dashed border-ink/40 bg-sheet p-4">
        <h2 className="font-semibold text-ink">
          নতুন নিয়ম যোগ করুন
        </h2>
        <div className="mt-3">
          <RuleForm />
        </div>
      </section>
    </div>
  );
}

function RuleForm({ rule }: { rule?: MessRule }) {
  const [state, action, pending] = useActionState<RuleState, FormData>(saveRule, {});
  const [dirty, setDirty] = useState(false);
  return (
    <form action={action} onChange={() => setDirty(true)} className="space-y-2">
      <input type="hidden" name="id" value={rule?.id ?? ""} />
      <label className="block">
        <span className="sr-only">নিয়ম (বাংলা)</span>
        <textarea name="text_bn" required rows={2} defaultValue={rule?.textBn} placeholder="নিয়মটি বাংলায় লিখুন" className="field" />
      </label>
      {(dirty || !rule) && (
        <button type="submit" disabled={pending} className="btn-primary px-4 py-1.5 text-sm">
          {pending ? "সংরক্ষণ হচ্ছে…" : rule ? "সংরক্ষণ করুন" : "নিয়ম যোগ করুন"}
        </button>
      )}
      {state.error && <p role="alert" className="text-sm text-due">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-credit">সংরক্ষিত হয়েছে।</p>}
    </form>
  );
}
