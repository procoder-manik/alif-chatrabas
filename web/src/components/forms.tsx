"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Modal } from "@/components/modal";
import { useFormStatus } from "react-dom";

export type ActionResult = { ok?: boolean; error?: string; message?: string };
type Action = (prev: ActionResult, form: FormData) => Promise<ActionResult>;

export function Submit({ children, pendingText = "সংরক্ষণ হচ্ছে…", className = "btn-primary" }: { children: React.ReactNode; pendingText?: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={className}>
      {pending ? <><span className="spinner" aria-hidden /> {pendingText}</> : children}
    </button>
  );
}

/**
 * A form bound to a server action: shows the result, and clears itself after a successful save
 * (set `keep` to leave the values, e.g. for edit forms).
 */
export function ActionForm({
  action,
  children,
  className,
  keep = false,
  onSuccess,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  keep?: boolean;
  /** e.g. close the modal the form lives in */
  onSuccess?: () => void;
}) {
  const [state, formAction] = useActionState<ActionResult, FormData>(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.ok) return;
    if (!keep) ref.current?.reset();
    onSuccess?.();
  }, [state, keep, onSuccess]);
  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      {(state.error || state.message) && (
        <p role={state.error ? "alert" : "status"} className={`text-sm ${state.error ? "text-due" : "text-credit"} sm:col-span-full`}>
          {state.error ?? state.message}
        </p>
      )}
    </form>
  );
}

/** "Cancel with reason" for money rows — opens a centered modal. */
export function VoidButton({ action, id, label = "বাতিল" }: { action: Action; id: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="text-sm text-danger underline underline-offset-4">
        {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`${label} করুন`} description="রেকর্ড মুছে যায় না; কারণসহ বাতিল হিসেবে থাকে এবং হিসাব থেকে বাদ যায়।" width="max-w-md">
        <ActionForm action={action} onSuccess={() => setOpen(false)} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <label className="block text-sm font-medium text-slate">
            কেন বাতিল করছেন?
            <input name="reason" required minLength={3} autoFocus className="field mt-1.5" placeholder="যেমন: ভুল এন্ট্রি" />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-outline">ফিরে যান</button>
            <Submit className="btn-primary bg-danger hover:bg-danger/90" pendingText="বাতিল হচ্ছে…">বাতিল নিশ্চিত করুন</Submit>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
