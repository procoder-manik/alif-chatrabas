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

type Tone = "plain" | "strong" | "due" | "credit" | "warn";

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
  const strong = tone === "strong";
  const valueColor = tone === "due" ? "text-danger" : tone === "credit" ? "text-emerald-600" : strong ? "text-white" : "text-navy";
  const iconBox = strong
    ? "bg-white/10 text-emerald"
    : tone === "due"
      ? "bg-danger/10 text-danger"
      : tone === "credit"
        ? "bg-emerald/10 text-emerald-600"
        : tone === "warn"
          ? "bg-amber/15 text-amber"
          : "bg-navy/5 text-navy";
  return (
    <div className={`rounded-[var(--radius-card)] border p-4 ${strong ? "border-navy bg-navy" : "border-line bg-surface shadow-[var(--shadow-soft)]"}`}>
      <div className="flex items-start justify-between gap-2">
        <dt className={`text-sm ${strong ? "text-white/70" : "text-muted"}`}>{label}</dt>
        {Icon && (
          <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${iconBox}`}>
            <Icon className="size-4" aria-hidden />
          </span>
        )}
      </div>
      <dd className={`display mt-2 text-2xl font-bold tabular-nums sm:text-[1.7rem] ${valueColor}`}>{value}</dd>
      {hint && <p className={`mt-1 text-xs ${strong ? "text-white/60" : "text-muted"}`}>{hint}</p>}
    </div>
  );
}

/** Previous / next month links that keep the rest of the page the same. */
export function MonthNav({ year, month, basePath }: { year: number; month: number; basePath: string }) {
  const prev = month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
  const next = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;
  return (
    <nav aria-label="মাস" className="flex items-center rounded-xl border border-line bg-surface p-1">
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
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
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
    ink: "bg-navy/5 text-navy ring-navy/10",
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

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const s = size === "sm" ? "size-8 text-xs" : size === "lg" ? "size-14 text-lg" : "size-10 text-sm";
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full bg-navy/5 font-bold text-navy ring-1 ring-navy/10 ${s}`}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
