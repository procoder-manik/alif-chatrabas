"use client"; // error boundaries must be client components

import { useEffect } from "react";
import Link from "next/link";
import { Home, RotateCcw, TriangleAlert } from "lucide-react";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[70dvh] items-center justify-center px-4 py-16">
      <div className="w-full max-w-md text-center">
        <span className="tex tex-indigo mx-auto flex size-20 items-center justify-center rounded-3xl">
          <TriangleAlert className="size-9" />
        </span>
        <h1 className="display mt-6 text-2xl font-bold text-ink">কিছু একটা গোলমাল হয়েছে</h1>
        <p className="mt-2 text-ink-soft">আপনার তথ্য ঠিক আছে — শুধু পাতাটি এই মুহূর্তে খোলা যায়নি। আবার চেষ্টা করুন; বারবার হলে মেস মনিটরকে জানান।</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => retry()} className="btn-primary h-11 px-6"><RotateCcw className="size-4" /> আবার চেষ্টা করুন</button>
          <Link href="/" className="btn-outline h-11 px-6"><Home className="size-4" /> হোমে ফিরে যান</Link>
        </div>
      </div>
    </main>
  );
}
