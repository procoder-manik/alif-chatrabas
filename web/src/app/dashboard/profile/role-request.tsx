"use client";

import { useTransition } from "react";
import { Clock3, X } from "lucide-react";
import { ActionForm, Submit } from "@/components/forms";
import { ROLE_CHOICES, ROLE_NAME } from "@/lib/roles";
import { cancelRoleRequest, requestRole } from "./actions";

export type MyRoleRequest = { id: string; role: string; status: string; created_at: string };

export function RoleRequest({ pending: requests }: { pending: MyRoleRequest[] }) {
  const [busy, start] = useTransition();
  return (
    <div className="space-y-4">
      {requests.length > 0 && (
        <ul className="space-y-2">
          {requests.map((r) => (
            <li key={r.id} className="flex items-center gap-2 rounded-xl bg-amber/10 px-3 py-2 text-sm text-amber-800">
              <Clock3 className="size-4 shrink-0" />
              <span className="flex-1"><b>{ROLE_NAME[r.role]}</b> — অ্যাডমিনের অনুমোদনের অপেক্ষায়</span>
              <button type="button" disabled={busy} onClick={() => start(async () => void (await cancelRoleRequest(r.id)))} className="rounded-full p-1 hover:bg-amber/20" aria-label="অনুরোধ বাতিল">
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <ActionForm action={requestRole} className="space-y-3">
        <select name="role" required defaultValue="" className="field" aria-label="দায়িত্ব">
          <option value="" disabled>কোন দায়িত্ব পেয়েছেন?</option>
          {ROLE_CHOICES.filter((r) => r.value).map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
        <input name="note" maxLength={200} className="field" placeholder="যেমন: ডিসেম্বর মাসের মিল ম্যানেজার" />
        <Submit pendingText="পাঠানো হচ্ছে…">অনুরোধ পাঠান</Submit>
      </ActionForm>
    </div>
  );
}
