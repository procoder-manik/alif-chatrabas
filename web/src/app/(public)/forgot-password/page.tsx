import type { Metadata } from "next";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "পাসওয়ার্ড ভুলে গেছেন" };

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-10 sm:py-16">
      <section className="rounded-[2rem] border border-white bg-white p-6 shadow-[var(--shadow-soft)] sm:p-10">
        <ForgotForm />
      </section>
    </main>
  );
}
