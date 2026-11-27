"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

export type ActionResult = { ok?: boolean; error?: string; message?: string };
type Action = (prev: ActionResult, form: FormData) => Promise<ActionResult>;

export function Submit({ children, pendingText = "সংরক্ষণ হচ্ছে…", className = "btn-primary" }: { children: React.ReactNode; pendingText?: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? pendingText : children}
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
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  keep?: boolean;
}) {
  const [state, formAction] = useActionState<ActionResult, FormData>(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && !keep) ref.current?.reset();
  }, [state, keep]);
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

/** Small inline "void with reason" control used on money rows. */
export function VoidButton({ action, id }: { action: Action; id: string }) {
  return (
    <details className="group relative">
      <summary className="cursor-pointer list-none text-sm text-due underline underline-offset-4">বাতিল</summary>
      <div className="absolute right-0 z-20 mt-2 w-64 rounded-card border border-rule bg-sheet p-3 shadow-lg">
        <ActionForm action={action} className="space-y-2">
          <input type="hidden" name="id" value={id} />
          <label className="block text-sm">
            কেন বাতিল করছেন?
            <input name="reason" required minLength={3} className="field mt-1" placeholder="যেমন: ভুল এন্ট্রি" />
          </label>
          <Submit className="btn-primary w-full bg-due px-3 py-1.5 text-sm hover:bg-due/90" pendingText="বাতিল হচ্ছে…">
            বাতিল নিশ্চিত করুন
          </Submit>
        </ActionForm>
      </div>
    </details>
  );
}
