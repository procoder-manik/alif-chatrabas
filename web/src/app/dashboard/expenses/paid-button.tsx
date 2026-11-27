"use client";

import { useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { markExpensePaid } from "./actions";

export function PaidButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={pending} onClick={() => start(async () => setErr((await markExpensePaid(id)).error))} className="btn-outline h-8 px-3 text-xs">
        <CheckCircle2 className="size-3.5 text-emerald-600" /> {pending ? "…" : "পরিশোধিত"}
      </button>
      {err && <span role="alert" className="text-xs text-danger">{err}</span>}
    </span>
  );
}
