import type { Metadata } from "next";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "নতুন পাসওয়ার্ড" };

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-10 sm:py-16">
      <section className="rounded-[2rem] border border-white bg-white p-6 shadow-[var(--shadow-soft)] sm:p-10">
        <ResetForm />
      </section>
    </main>
  );
}
