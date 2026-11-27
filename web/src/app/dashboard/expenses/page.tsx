import { Suspense } from "react";
import type { Metadata } from "next";
import { Loading } from "@/components/loading";
import { ExpensesView } from "./expenses-view";

export const metadata: Metadata = { title: "অন্যান্য খরচ" };

async function Content({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  return <ExpensesView m={m} basePath="/dashboard/expenses" title="অন্যান্য খরচ" subtitle="খালা, খড়ি, সাবান ও অন্যান্য ভাগাভাগির খরচ" utilities={false} />;
}

export default function Page(props: Parameters<typeof Content>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}
