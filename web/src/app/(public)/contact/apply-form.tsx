"use client";

import { useActionState } from "react";
import { applyForSeat, type ApplyState } from "./actions";

const FIELDS = [
  { name: "full_name", bn: "পূর্ণ নাম", type: "text", required: true, auto: "name" },
  { name: "phone", bn: "মোবাইল", type: "tel", required: true, auto: "tel" },
  { name: "whatsapp", bn: "হোয়াটসঅ্যাপ", type: "tel" },
  { name: "email", bn: "ইমেইল", type: "email", auto: "email" },
  { name: "home_address", bn: "বাড়ির ঠিকানা", type: "text", auto: "street-address" },
  { name: "intended_join", bn: "কবে থেকে থাকতে চান", type: "date" },
] as const;

export function ApplyForm() {
  const [state, action, pending] = useActionState<ApplyState, FormData>(applyForSeat, {});
  if (state.ok) {
    return (
      <p role="status" className="text-lg text-credit">
        আবেদন জমা হয়েছে। মেস মনিটর শিগগিরই আপনার সঙ্গে যোগাযোগ করবেন।
      </p>
    );
  }
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      {FIELDS.map((f) => (
        <label key={f.name} className="block">
          <span className="text-sm font-medium">
            {f.bn} {"required" in f && <span className="text-due">*</span>}
          </span>
          <input
            name={f.name}
            type={f.type}
            required={"required" in f}
            autoComplete={"auto" in f ? f.auto : undefined}
            className="field mt-1"
          />
        </label>
      ))}
      <label className="block sm:col-span-2">
        <span className="text-sm font-medium">
          কিছু বলতে চাইলে
        </span>
        <textarea name="message" rows={3} className="field mt-1" />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {state.error && (
        <p role="alert" className="text-sm text-due sm:col-span-2">
          {state.error}
        </p>
      )}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "জমা হচ্ছে…" : "আবেদন জমা দিন"}
        </button>
      </div>
    </form>
  );
}
