import type { Metadata } from "next";
import { ApplyForm } from "./apply-form";

export const metadata: Metadata = { title: "যোগাযোগ" };

export default function ContactPage() {
  return (
    <main className="mx-auto grid max-w-6xl gap-12 px-4 py-12 lg:grid-cols-[1fr_1.4fr]">
      <div>
        <h1 className="display text-6xl font-extrabold text-ink">যোগাযোগ</h1>
        <address className="mt-6 text-lg not-italic leading-relaxed">
          আলিফ ছাত্রাবাস
          <br />
          মির্জাপুর, দিনাজপুর
        </address>
      </div>
      <section aria-labelledby="apply" className="rounded-card border border-rule bg-sheet p-6 sm:p-8">
        <h2 id="apply" className="display text-3xl font-bold text-ink">
          মেসে থাকতে চাইলে আবেদন করুন
        </h2>
        <p className="mt-2 text-muted">সিট খালি থাকলে মেস মনিটর ফোন করবেন।</p>
        <div className="mt-6">
          <ApplyForm />
        </div>
      </section>
    </main>
  );
}
