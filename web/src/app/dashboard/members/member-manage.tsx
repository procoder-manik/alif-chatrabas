"use client";

import { useState } from "react";
import { LogOut, Pencil, RotateCcw, Trash2, UserPlus } from "lucide-react";
import { Modal } from "@/components/modal";
import { ActionForm, Submit } from "@/components/forms";
import { ActionButton } from "@/components/action-button";
import { addMember, deleteMember, leaveMember, rejoinMember, updateMember } from "./actions";

export type MemberEdit = {
  id: string; full_name: string; phone: string | null; email: string | null; institution: string | null;
  education: string | null; blood_group: string | null; home_address: string | null; joined_on: string;
  rent_amount: number | null; rice_lunch_pots: number | null; rice_night_pots: number | null;
};

const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <label className={`block text-sm font-medium text-slate ${wide ? "sm:col-span-2" : ""}`}>{label}<span className="mt-1.5 block">{children}</span></label>;
}

function MemberFields({ m, today }: { m?: MemberEdit; today: string }) {
  return (
    <>
      {m && <input type="hidden" name="id" value={m.id} />}
      <Field label="নাম *" wide><input name="full_name" required minLength={2} defaultValue={m?.full_name} className="field" autoFocus /></Field>
      <Field label="মোবাইল"><input name="phone" type="tel" defaultValue={m?.phone ?? ""} className="field" /></Field>
      <Field label="ইমেইল"><input name="email" type="email" defaultValue={m?.email ?? ""} className="field" /></Field>
      <Field label="প্রতিষ্ঠান"><input name="institution" defaultValue={m?.institution ?? ""} className="field" /></Field>
      <Field label="বিভাগ / শ্রেণি"><input name="education" defaultValue={m?.education ?? ""} className="field" /></Field>
      <Field label="রক্তের গ্রুপ">
        <select name="blood_group" defaultValue={m?.blood_group ?? ""} className="field">
          <option value="">—</option>
          {BLOOD.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
      </Field>
      <Field label="যোগদানের তারিখ *"><input name="joined_on" type="date" required defaultValue={m?.joined_on ?? today} className="field" /></Field>
      <Field label="বাড়ি" wide><input name="home_address" defaultValue={m?.home_address ?? ""} className="field" /></Field>
      <Field label="সিট ভাড়া (৳)"><input name="rent_amount" type="number" min={0} defaultValue={m?.rent_amount ?? ""} className="field" /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="দুপুরে চাল (পট)"><input name="rice_lunch_pots" type="number" min={0} max={5} step="0.5" defaultValue={m?.rice_lunch_pots ?? 1} className="field" /></Field>
        <Field label="রাতে চাল (পট)"><input name="rice_night_pots" type="number" min={0} max={5} step="0.5" defaultValue={m?.rice_night_pots ?? 1} className="field" /></Field>
      </div>
    </>
  );
}

function FormModal({ title, action, m, today, onClose }: { title: string; action: typeof addMember; m?: MemberEdit; today: string; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={title} width="max-w-xl">
      <ActionForm action={action} keep={!!m} onSuccess={onClose} className="grid gap-3 sm:grid-cols-2">
        <MemberFields m={m} today={today} />
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" onClick={onClose} className="btn-outline">ফিরে যান</button>
          <Submit>সংরক্ষণ করুন</Submit>
        </div>
      </ActionForm>
    </Modal>
  );
}

export function AddMemberButton({ today }: { today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-primary"><UserPlus className="size-4" /> নতুন সদস্য</button>
      {open && <FormModal title="নতুন সদস্য যুক্ত করুন" action={addMember} today={today} onClose={() => setOpen(false)} />}
    </>
  );
}

export function MemberRowActions({ m, past, today }: { m: MemberEdit; past: boolean; today: string }) {
  const [mode, setMode] = useState<"edit" | "leave" | null>(null);
  const close = () => setMode(null);
  return (
    <span className="flex flex-wrap items-center justify-end gap-1.5">
      <button type="button" onClick={() => setMode("edit")} className="btn-ghost h-8 px-2 text-xs" title="তথ্য বদলান"><Pencil className="size-3.5" /> বদলান</button>
      {past ? (
        <ActionButton run={() => rejoinMember(m.id)} confirm={`${m.full_name} আবার বর্তমান সদস্য হবেন।`} confirmLabel="হ্যাঁ, সক্রিয় করুন" className="btn-ghost h-8 px-2 text-xs text-emerald-700">
          <RotateCcw className="size-3.5" /> আবার সক্রিয় করুন
        </ActionButton>
      ) : (
        <button type="button" onClick={() => setMode("leave")} className="btn-ghost h-8 px-2 text-xs text-amber-700"><LogOut className="size-3.5" /> মেস ছেড়েছেন</button>
      )}
      <ActionButton
        run={() => deleteMember(m.id)}
        confirm={`${m.full_name} নামটি স্থায়ীভাবে মুছে যাবে। শুধু ভুল করে যোগ করা নামের জন্য — হিসাব থাকলে মোছা যাবে না।`}
        confirmLabel="হ্যাঁ, মুছে ফেলুন"
        className="btn-ghost h-8 px-2 text-xs text-danger"
        title="মুছুন"
      >
        <Trash2 className="size-3.5" />
      </ActionButton>
      {mode === "edit" && <FormModal title={`${m.full_name} — তথ্য বদলান`} action={updateMember} m={m} today={today} onClose={close} />}
      {mode === "leave" && (
        <Modal open onClose={close} title={`${m.full_name} — মেস ছেড়েছেন`} description="পুরোনো হিসাব থেকে যাবে। শেষ দিনের পরের বাজার ও টয়লেটের দায়িত্ব খালি হবে।" width="max-w-md">
          <ActionForm action={leaveMember} onSuccess={close} className="space-y-4">
            <input type="hidden" name="id" value={m.id} />
            <Field label="মেসে শেষ দিন"><input name="left_on" type="date" required defaultValue={today} className="field" /></Field>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={close} className="btn-outline">ফিরে যান</button>
              <Submit pendingText="হচ্ছে…">নিশ্চিত করুন</Submit>
            </div>
          </ActionForm>
        </Modal>
      )}
    </span>
  );
}
