"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Modal } from "@/components/modal";
import { ActionForm, Submit } from "@/components/forms";
import { updateExpense } from "./actions";

export type EditableExpense = {
  id: string; date: string; categoryId: number; description: string | null; amount: number; due: string | null; status: string;
};

export function EditExpenseButton({ row, categories, min, max }: { row: EditableExpense; categories: { id: number; name: string }[]; min: string; max: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost h-8 px-2 text-muted hover:text-navy" aria-label="খরচ বদলান" title="বদলান">
        <Pencil className="size-4" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="খরচ বদলান" description="ভুল হয়ে থাকলে ঠিক করে সংরক্ষণ করুন — কে কী বদলেছেন তা কার্যক্রম লগে থাকে" width="max-w-xl">
        <ActionForm action={updateExpense} keep onSuccess={() => setOpen(false)} className="grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="id" value={row.id} />
          <label className="text-sm font-medium text-slate">তারিখ
            <input type="date" name="expense_date" defaultValue={row.date} min={min} max={max} required className="field mt-1.5" />
          </label>
          <label className="text-sm font-medium text-slate">খাত
            <select name="category_id" defaultValue={row.categoryId} className="field mt-1.5">
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate">টাকা (৳)
            <input type="number" name="amount" min={0.01} step="0.01" defaultValue={row.amount} required className="field mt-1.5" />
          </label>
          <label className="text-sm font-medium text-slate">অবস্থা
            <select name="status" defaultValue={row.status} className="field mt-1.5">
              <option value="paid">পরিশোধিত</option>
              <option value="unpaid">অপরিশোধিত</option>
            </select>
          </label>
          <label className="text-sm font-medium text-slate">পরিশোধের শেষ তারিখ (ঐচ্ছিক)
            <input type="date" name="due_date" defaultValue={row.due ?? ""} className="field mt-1.5" />
          </label>
          <label className="text-sm font-medium text-slate">বিবরণ
            <input name="description" defaultValue={row.description ?? ""} maxLength={200} className="field mt-1.5" />
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-outline">ফিরে যান</button>
            <Submit>সংরক্ষণ করুন</Submit>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
