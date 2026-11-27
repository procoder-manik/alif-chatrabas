"use client";

import { useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { decideLink } from "./actions";

export function LinkDecision({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  const go = (approve: boolean) =>
    start(async () => {
      const r = await decideLink(id, approve);
      setErr(r.error);
    });
  return (
    <span className="flex flex-wrap items-center justify-end gap-1.5">
      <button type="button" disabled={pending} onClick={() => go(true)} className="btn-accent h-8 px-3 text-xs">
        <Check className="size-3.5" /> অনুমোদন
      </button>
      <button type="button" disabled={pending} onClick={() => go(false)} className="btn-ghost h-8 px-2 text-xs text-danger">
        <X className="size-3.5" /> বাতিল
      </button>
      {err && <span role="alert" className="w-full text-right text-xs text-danger">{err}</span>}
    </span>
  );
}
