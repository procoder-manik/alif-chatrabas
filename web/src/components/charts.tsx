"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

const NAVY = "#2563eb";
const EMERALD = "#06b6d4";
const RED = "#dc2626";
const GRID = "#e6ebf3";
const AXIS = { fontSize: 11, fill: "#64748b" };

const taka = (n: number) => `৳${Math.round(n).toLocaleString("en-IN")}`;

function TipBox({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold text-navy">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center gap-2 text-slate">
          {r.color && <span className="size-2 rounded-full" style={{ background: r.color }} />}
          {r.label}: <span className="font-semibold text-navy">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

/** Meals per day this month. */
export function DailyMealsChart({ data }: { data: { day: number; meals: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="day" tick={AXIS} tickLine={false} axisLine={false} interval={2} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip
          cursor={{ fill: "rgba(23,37,84,0.05)" }}
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <TipBox title={`${label} তারিখ`} rows={[{ label: "মিল", value: String(payload[0].value), color: NAVY }]} />
            ) : null
          }
        />
        <Bar dataKey="meals" fill={NAVY} radius={[4, 4, 0, 0]} maxBarSize={18} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Running totals: money collected vs. spent on the market. */
export function CashFlowChart({ data }: { data: { day: number; market: number; deposits: number }[] }) {
  const series: { day: number; deposits: number; market: number }[] = [];
  for (const d of data) {
    const prev = series[series.length - 1] ?? { deposits: 0, market: 0 };
    series.push({ day: d.day, deposits: prev.deposits + d.deposits, market: prev.market + d.market });
  }
  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={series} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
        <defs>
          <linearGradient id="dep" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={EMERALD} stopOpacity={0.25} />
            <stop offset="100%" stopColor={EMERALD} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="day" tick={AXIS} tickLine={false} axisLine={false} interval={2} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
        <Tooltip
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <TipBox
                title={`${label} তারিখ পর্যন্ত`}
                rows={[
                  { label: "মোট জমা", value: taka(Number(payload[0].payload.deposits)), color: EMERALD },
                  { label: "বাজার খরচ", value: taka(Number(payload[0].payload.market)), color: NAVY },
                ]}
              />
            ) : null
          }
        />
        <Area type="monotone" dataKey="deposits" stroke={EMERALD} strokeWidth={2} fill="url(#dep)" />
        <Area type="monotone" dataKey="market" stroke={NAVY} strokeWidth={2} fill="transparent" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Each member's running balance: green = will get money back, red = owes. */
export function BalanceChart({ data }: { data: { name: string; balance: number }[] }) {
  const sorted = [...data].sort((a, b) => a.balance - b.balance);
  return (
    <ResponsiveContainer width="100%" height={Math.max(220, sorted.length * 24)}>
      <BarChart data={sorted} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 0 }}>
        <CartesianGrid stroke={GRID} horizontal={false} />
        <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}`} />
        <YAxis type="category" dataKey="name" tick={AXIS} tickLine={false} axisLine={false} width={84} />
        <ReferenceLine x={0} stroke="#94a3b8" />
        <Tooltip
          cursor={{ fill: "rgba(23,37,84,0.04)" }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <TipBox
                title={String(payload[0].payload.name)}
                rows={[{
                  label: Number(payload[0].value) < 0 ? "দিবে" : "পাবে",
                  value: taka(Math.abs(Number(payload[0].value))),
                  color: Number(payload[0].value) < 0 ? RED : EMERALD,
                }]}
              />
            ) : null
          }
        />
        <Bar dataKey="balance" radius={4} maxBarSize={14}>
          {sorted.map((d) => (
            <Cell key={d.name} fill={d.balance < 0 ? RED : EMERALD} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
