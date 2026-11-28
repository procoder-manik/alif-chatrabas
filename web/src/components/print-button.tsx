"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label = "প্রিন্ট / PDF" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-outline print:hidden">
      <Printer className="size-4" /> {label}
    </button>
  );
}
