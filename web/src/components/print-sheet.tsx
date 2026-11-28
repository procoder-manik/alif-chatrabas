import { School } from "lucide-react";
import { getSiteInfo } from "@/lib/data/public";
import { publicUrl } from "@/lib/media";
import { dateBn, todayBD } from "@/lib/format";

/**
 * Wraps anything that can be printed or downloaded as PDF. On screen it is invisible;
 * on paper / in the PDF it adds the mess's branded header on top and a footer below.
 * Pair it with <PrintActions target={id} /> somewhere on the page.
 */
export async function PrintSheet({
  id,
  title,
  subtitle,
  children,
  className,
}: {
  id: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const site = await getSiteInfo();
  const logo = publicUrl("gallery", site.logo, 256);
  const phone = site.numbers[0];
  return (
    <div id={id} className={className}>
      <div className="print-only print-head print-keep mb-6 overflow-hidden rounded-2xl border border-[#dbe3f0]">
        <div className="flex items-center gap-4 bg-[linear-gradient(120deg,#172554,#1d4ed8_60%,#0891b2)] px-6 py-4 text-white">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- must load inside the PDF copy too
            <img src={logo} alt="" crossOrigin="anonymous" className="size-14 shrink-0 rounded-xl bg-white object-contain p-1" />
          ) : (
            <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <School className="size-8" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="display text-2xl font-extrabold leading-tight">{site.name}</p>
            <p className="mt-0.5 text-sm text-white/80">
              {site.address}
              {phone ? ` · ${phone.number}` : ""}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-lg font-bold leading-tight">{title}</p>
            {subtitle && <p className="mt-0.5 text-sm text-white/80">{subtitle}</p>}
          </div>
        </div>
        <div className="h-1.5 bg-[linear-gradient(90deg,#2563eb,#22d3ee)]" />
      </div>

      {children}

      <div className="print-only print-keep mt-8 border-t border-[#dbe3f0] pt-2 text-[11px] text-muted">
        <div className="flex justify-between gap-4">
          <span>{site.name} — অনলাইন হিসাব থেকে তৈরি</span>
          <span>তৈরির তারিখ: {dateBn(todayBD(), true)}</span>
        </div>
      </div>
    </div>
  );
}
