"use client";

import { useState } from "react";
import { Download, Printer } from "lucide-react";

const A4_W = 794; // px at 96 dpi
const MARGIN = 28; // pt, top and bottom of every PDF page

/**
 * Makes a real A4 PDF file of the element with id `target` and downloads it.
 * Works the same on phones (where the browser's print window often does nothing).
 */
async function downloadPdf(target: string, fileName: string) {
  const source = document.getElementById(target);
  if (!source) throw new Error("missing");
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);

  // An A4-wide copy placed off-screen, so the visible page does not jump around.
  const box = document.createElement("div");
  box.className = "pdf-capture";
  const copy = source.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  // carry over what was typed into inputs (cloneNode copies only the attributes)
  const from = source.querySelectorAll("input, textarea, select");
  copy.querySelectorAll("input, textarea, select").forEach((el, i) => {
    const v = (from[i] as HTMLInputElement).value;
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) el.checked = (from[i] as HTMLInputElement).checked;
    else el.setAttribute("value", v);
  });
  box.appendChild(copy);
  document.body.appendChild(box);
  try {
    await document.fonts.ready;
    await Promise.all(
      [...box.querySelectorAll("img")].map((img) => (img.complete ? null : new Promise((r) => ((img.onload = r), (img.onerror = r))))),
    );
    const scale = 2;
    const canvas = await toCanvas(box, {
      pixelRatio: scale,
      backgroundColor: "#ffffff",
      width: A4_W,
      height: box.scrollHeight,
      // the copy sits off-screen; inside the picture it must start at the top-left corner
      style: { position: "static", left: "0", top: "0", transform: "none" },
    });

    // Page breaks fall between table rows / blocks, never through one.
    const top = box.getBoundingClientRect().top;
    const breaks = [...box.querySelectorAll("tr, .print-keep, .panel, h2, h3, p")]
      .map((el) => Math.round((el.getBoundingClientRect().bottom - top) * scale))
      .sort((a, b) => a - b);

    const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
    const pw = pdf.internal.pageSize.getWidth();
    const ph = pdf.internal.pageSize.getHeight();
    const pageH = Math.floor((canvas.width * (ph - 2 * MARGIN)) / pw);
    let y = 0;
    let page = 0;
    while (y < canvas.height - 4) {
      let end = Math.min(y + pageH, canvas.height);
      if (end < canvas.height) {
        const fit = breaks.filter((b) => b > y + pageH * 0.4 && b <= end).pop();
        if (fit) end = fit;
      }
      const slice = document.createElement("canvas");
      slice.width = canvas.width;
      slice.height = end - y;
      const ctx = slice.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(canvas, 0, y, canvas.width, slice.height, 0, 0, canvas.width, slice.height);
      if (page) pdf.addPage();
      pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", 0, page ? MARGIN : 8, pw, (slice.height * pw) / canvas.width);
      pdf.setFontSize(8);
      pdf.setTextColor(140);
      pdf.text(`${page + 1}`, pw / 2, ph - 12, { align: "center" });
      y = end;
      page += 1;
    }
    pdf.save(`${fileName}.pdf`);
  } finally {
    box.remove();
  }
}

export function PrintActions({ target, fileName, className = "" }: { target: string; fileName: string; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const download = async () => {
    setBusy(true);
    setErr(false);
    try {
      await downloadPdf(target, fileName);
    } catch (e) {
      console.error(e);
      setErr(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`no-print flex flex-wrap items-center gap-2 print:hidden ${className}`}>
      <button type="button" onClick={download} disabled={busy} aria-busy={busy} className="btn-primary h-9 px-4">
        {busy ? <span className="spinner" aria-hidden /> : <Download className="size-4" />} {busy ? "PDF তৈরি হচ্ছে…" : "PDF ডাউনলোড"}
      </button>
      <button type="button" onClick={() => window.print()} className="btn-outline h-9">
        <Printer className="size-4" /> প্রিন্ট
      </button>
      {err && <span role="alert" className="text-xs text-danger">PDF তৈরি করা যায়নি — আবার চেষ্টা করুন বা ‘প্রিন্ট’ চাপুন</span>}
    </div>
  );
}
