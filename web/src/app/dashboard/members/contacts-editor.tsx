"use client";

import { useState, useTransition } from "react";
import { ChefHat, Home, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { ActionForm, Submit } from "@/components/forms";
import { Modal } from "@/components/modal";
import { Field } from "@/components/ui";
import { deleteContact, saveContact } from "./actions";

export type ContactRow = {
  id: string; kind: "owner" | "khala" | "other"; name: string; title_bn: string | null; phone: string | null;
  show_phone: boolean; address: string | null; note: string | null; since: string | null;
};

const KIND: Record<ContactRow["kind"], { label: string; icon: typeof Home }> = {
  owner: { label: "মেস মালিক", icon: Home },
  khala: { label: "রাঁধুনি (খালা)", icon: ChefHat },
  other: { label: "অন্যান্য", icon: UserRound },
};

export function ContactsEditor({ rows }: { rows: ContactRow[] }) {
  const [edit, setEdit] = useState<ContactRow | "new" | null>(null);
  const [pending, start] = useTransition();
  const current = edit === "new" ? null : edit;
  return (
    <div className="space-y-3">
      {rows.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {rows.map((c) => {
            const K = KIND[c.kind];
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="flex size-9 items-center justify-center rounded-full bg-navy text-white"><K.icon className="size-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-navy">{c.name}</p>
                  <p className="text-xs text-muted">{c.title_bn ?? K.label}{c.phone && ` · ${c.phone}${c.show_phone ? "" : " (শুধু সদস্যরা দেখবেন)"}`}</p>
                </div>
                <button type="button" onClick={() => setEdit(c)} className="btn-ghost h-8 px-2 text-xs"><Pencil className="size-3.5" /> সম্পাদনা</button>
                <button type="button" disabled={pending} onClick={() => start(async () => void (await deleteContact(c.id)))} className="btn-ghost h-8 px-2 text-xs text-danger" aria-label="মুছুন">
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted">এখনো কারও তথ্য যোগ করা হয়নি।</p>
      )}
      <button type="button" onClick={() => setEdit("new")} className="btn-outline"><Plus className="size-4" /> নতুন তথ্য যোগ করুন</button>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={current ? "তথ্য সম্পাদনা" : "মালিক / খালার তথ্য"} width="max-w-xl">
        {edit && (
          <ActionForm key={current?.id ?? "new"} action={saveContact} keep onSuccess={() => setEdit(null)} className="grid gap-4 sm:grid-cols-2">
            {current && <input type="hidden" name="id" value={current.id} />}
            <Field label="কে">
              <select name="kind" defaultValue={current?.kind ?? "owner"} className="field">
                {Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </Field>
            <Field label="নাম">
              <input name="name" required minLength={2} defaultValue={current?.name} className="field" />
            </Field>
            <Field label="পদবি (ঐচ্ছিক)" hint="যেমন: বাড়িওয়ালা, রাঁধুনি">
              <input name="title_bn" defaultValue={current?.title_bn ?? ""} className="field" />
            </Field>
            <Field label="মোবাইল">
              <input name="phone" type="tel" defaultValue={current?.phone ?? ""} className="field" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="ঠিকানা">
                <input name="address" defaultValue={current?.address ?? ""} className="field" />
              </Field>
            </div>
            <Field label="কবে থেকে">
              <input name="since" type="date" defaultValue={current?.since ?? ""} className="field" />
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input type="checkbox" name="show_phone" defaultChecked={current?.show_phone ?? true} className="size-4 accent-navy" /> মোবাইল সবাই দেখবে
            </label>
            <div className="sm:col-span-2">
              <Field label="নোট" hint="যেমন: ভাড়া কবে দিতে হয়, খালা কখন আসেন">
                <textarea name="note" rows={2} defaultValue={current?.note ?? ""} className="field" />
              </Field>
            </div>
            <div className="sm:col-span-2"><Submit>সংরক্ষণ করুন</Submit></div>
          </ActionForm>
        )}
      </Modal>
    </div>
  );
}
