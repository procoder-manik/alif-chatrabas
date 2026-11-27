"use client";

import { useState, useTransition } from "react";
import { BadgeCheck } from "lucide-react";
import { approveMarketDay } from "./actions";

export function ApproveButton({ dayId }: { dayId: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string>();
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => setMsg((await approveMarketDay(dayId)).error))}
        className="btn-accent h-8 px-3 text-xs"
      >
        <BadgeCheck className="size-3.5" /> {pending ? "অনুমোদন হচ্ছে…" : "অনুমোদন"}
      </button>
      {msg && <span role="alert" className="text-xs text-danger">{msg}</span>}
    </span>
  );
}
