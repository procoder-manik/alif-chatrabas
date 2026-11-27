import { Suspense } from "react";
import type { Metadata } from "next";
import { Loading } from "@/components/loading";
import { ExpensesView } from "../expenses/expenses-view";

export const metadata: Metadata = { title: "বিদ্যুৎ ও বিল" };

async function Content({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  return <ExpensesView m={m} basePath="/dashboard/bills" title="বিদ্যুৎ ও বিল" subtitle="বিদ্যুৎ, গ্যাস, পানি ও ইন্টারনেট বিল" utilities={true} />;
}

export default function Page(props: Parameters<typeof Content>[0]) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}
