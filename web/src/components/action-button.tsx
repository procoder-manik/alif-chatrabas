"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/components/forms";
import { Modal } from "@/components/modal";

/**
 * A button that runs a server action (bound with its arguments). With `confirm`, it first asks
 * in a centered modal — use for anything that removes data.
 */
export function ActionButton({
  run,
  children,
  className = "btn-ghost h-8 px-2 text-xs",
  confirm,
  confirmLabel = "হ্যাঁ, নিশ্চিত",
  title,
}: {
  run: () => Promise<ActionResult>;
  children: React.ReactNode;
  className?: string;
  confirm?: string;
  confirmLabel?: string;
  title?: string;
}) {
  const [pending, start] = useTransition();
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState<string>();
  const go = () =>
    start(async () => {
      const r = await run();
      setErr(r.error);
      if (!r.error) setAsk(false);
    });
  return (
    <>
      <button type="button" disabled={pending} title={title} onClick={() => (confirm ? setAsk(true) : go())} aria-busy={pending} className={className}>
        {pending && !ask ? <span className="spinner" aria-hidden /> : null}
        {children}
      </button>
      {err && !ask && <span role="alert" className="text-xs text-danger">{err}</span>}
      {confirm && (
        <Modal open={ask} onClose={() => setAsk(false)} title="নিশ্চিত করুন" width="max-w-md">
          <p className="text-sm text-slate">{confirm}</p>
          {err && <p role="alert" className="mt-3 text-sm text-danger">{err}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => setAsk(false)} className="btn-outline">ফিরে যান</button>
            <button type="button" disabled={pending} onClick={go} className="btn-primary bg-danger hover:bg-danger/90">{pending && <span className="spinner" aria-hidden />}{confirmLabel}</button>
          </div>
        </Modal>
      )}
    </>
  );
}
