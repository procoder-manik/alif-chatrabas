import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { monthBn } from "@/lib/format";

/** Page title row: heading, optional subtitle and actions on the right. */
export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="display text-2xl font-bold text-navy sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function StatGrid({ children, cols = 4 }: { children: React.ReactNode; cols?: 2 | 3 | 4 }) {
  const c = cols === 4 ? "lg:grid-cols-4" : cols === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2";
  return <dl className={`grid grid-cols-2 gap-3 sm:gap-4 ${c}`}>{children}</dl>;
}

type Tone = "plain" | "strong" | "indigo" | "green" | "cyan" | "due" | "credit" | "warn";
const TEXTURE: Partial<Record<Tone, string>> = { strong: "tex-blue", indigo: "tex-indigo", green: "tex-green", cyan: "tex-cyan" };

export function Stat({
  label,
  value,
  tone = "plain",
  icon: Icon,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  tone?: Tone;
  icon?: LucideIcon;
  hint?: React.ReactNode;
}) {
  const strong = tone in TEXTURE;
  const valueColor = tone === "due" ? "text-danger" : tone === "credit" ? "text-emerald-600" : strong ? "text-white" : "text-navy";
  const iconBox = strong
    ? "bg-white/20 text-white ring-1 ring-white/30"
    : tone === "due"
      ? "bg-danger/10 text-danger"
      : tone === "credit"
        ? "bg-emerald/10 text-emerald-600"
        : tone === "warn"
          ? "bg-amber/15 text-amber"
          : "bg-navy text-white";
  return (
    <div className={`rounded-[var(--radius-card)] p-4 sm:p-5 ${strong ? `tex ${TEXTURE[tone]}` : "border border-white bg-surface shadow-[var(--shadow-soft)]"}`}>
      <div className="flex items-start justify-between gap-2">
        <dt className={`text-sm font-medium ${strong ? "text-white/90" : "text-slate"}`}>{label}</dt>
        {Icon && (
          <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${iconBox}`}>
            <Icon className="size-4" aria-hidden />
          </span>
        )}
      </div>
      <dd className={`display mt-2 text-2xl font-bold tabular-nums sm:text-[1.7rem] ${valueColor}`}>{value}</dd>
      {hint && <p className={`mt-1 text-xs ${strong ? "text-white/80" : "text-muted"}`}>{hint}</p>}
    </div>
  );
}

/** Previous / next month links that keep the rest of the page the same. */
export function MonthNav({ year, month, basePath }: { year: number; month: number; basePath: string }) {
  const prev = month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
  const next = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;
  return (
    <nav aria-label="মাস" className="flex items-center rounded-full border border-line bg-surface p-1 shadow-[var(--shadow-soft)]">
      <Link href={`${basePath}?m=${prev}`} className="btn-ghost h-8 px-2" aria-label="আগের মাস">
        <ChevronLeft className="size-4" />
      </Link>
      <span className="min-w-28 px-2 text-center text-sm font-semibold text-navy">
        {monthBn(month)} {year}
      </span>
      <Link href={`${basePath}?m=${next}`} className="btn-ghost h-8 px-2" aria-label="পরের মাস">
        <ChevronRight className="size-4" />
      </Link>
    </nav>
  );
}

export function Card({
  title,
  description,
  children,
  action,
  flush = false,
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  flush?: boolean;
}) {
  return (
    <section className="panel overflow-hidden">
      {title && (
        <div className="flex items-start justify-between gap-3 border-b border-line/70 px-5 py-4">
          <div>
            <h2 className="display text-base font-bold text-navy">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function Badge({ tone, children }: { tone: "ok" | "warn" | "due" | "muted" | "ink"; children: React.ReactNode }) {
  const c = {
    ok: "bg-emerald/10 text-emerald-600 ring-emerald/20",
    warn: "bg-amber/10 text-amber-700 ring-amber/25",
    due: "bg-danger/10 text-danger ring-danger/20",
    muted: "bg-canvas text-muted ring-line",
    ink: "bg-brand-50 text-brand-600 ring-brand/15",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${c}`}>{children}</span>;
}

export function Empty({ icon: Icon, title, children }: { icon?: LucideIcon; title?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[var(--radius-card)] border border-dashed border-line px-4 py-10 text-center">
      {Icon && <Icon className="size-8 text-muted/60" aria-hidden />}
      {title && <p className="font-semibold text-navy">{title}</p>}
      {children && <p className="max-w-sm text-sm text-muted">{children}</p>}
    </div>
  );
}

export function Notice({ tone = "warn", children }: { tone?: "warn" | "due" | "ok"; children: React.ReactNode }) {
  const c = tone === "due" ? "border-danger/20 bg-danger/5 text-danger" : tone === "ok" ? "border-emerald/20 bg-emerald/5 text-emerald-600" : "border-amber/30 bg-amber/10 text-amber-800";
  return <p className={`rounded-xl border px-4 py-3 text-sm ${c}`}>{children}</p>;
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate">{label}</span>
      <span className="mt-1.5 block">{children}</span>
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Avatar({ name, src, size = "md" }: { name: string; src?: string | null; size?: "sm" | "md" | "lg" | "xl" }) {
  const s = size === "sm" ? "size-8 text-xs" : size === "lg" ? "size-14 text-lg" : size === "xl" ? "size-28 text-4xl" : "size-10 text-sm";
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL, already resized on upload
    return <img src={src} alt="" className={`shrink-0 rounded-full object-cover ring-1 ring-navy/10 ${s}`} />;
  }
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full bg-navy/5 font-bold text-navy ring-1 ring-navy/10 ${s}`}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
