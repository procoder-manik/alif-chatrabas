"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary print:hidden">
      <Printer className="size-4" /> প্রিন্ট / PDF
    </button>
  );
}
