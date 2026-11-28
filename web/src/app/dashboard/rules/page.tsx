import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Loading } from "@/components/loading";
import { getRules } from "@/lib/data/rules";
import { getViewer } from "@/lib/data/viewer";
import { RuleEditor } from "./rule-editor";

export const metadata: Metadata = { title: "নিয়মাবলী সম্পাদনা" };

async function RulesAdminContent() {
  const viewer = await getViewer();
  const canEdit = viewer.demo || viewer.roles.some((r) => r === "admin" || r === "monitor");
  const { rules } = await getRules({ includeInactive: true });

  return (
    <main className="max-w-3xl">
      <h1 className="display text-2xl font-bold text-navy sm:text-3xl">
        মেসের নিয়মাবলী
      </h1>
      <p className="mt-2 text-muted">
        এখানে যা বদলাবেন তা সঙ্গে সঙ্গে{" "}
        <Link href="/rules" className="text-ink underline underline-offset-4">
          নিয়মাবলী পেজে
        </Link>{" "}
        দেখাবে। লুকানো নিয়ম পেজে দেখায় না, কিন্তু মুছে যায় না।
      </p>
      <div className="mt-8">
        {canEdit ? (
          <RuleEditor rules={rules} />
        ) : (
          <p className="text-lg">শুধু অ্যাডমিন বা মেস মনিটর নিয়ম বদলাতে পারেন।</p>
        )}
      </div>
    </main>
  );
}

export default function RulesAdminPage() {
  return (
    <Suspense fallback={<Loading />}>
      <RulesAdminContent />
    </Suspense>
  );
}
