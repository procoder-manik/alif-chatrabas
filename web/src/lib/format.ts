const BN_MONTHS = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
];
const BN_DAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];

export const monthBn = (month: number) => BN_MONTHS[month - 1];

/** "27 নভেম্বর, বৃহস্পতিবার" */
export function dateBn(iso: string, withDay = false) {
  const d = new Date(`${iso}T00:00:00`);
  const s = `${d.getDate()} ${BN_MONTHS[d.getMonth()]}`;
  return withDay ? `${s}, ${BN_DAYS[d.getDay()]}` : s;
}

export function taka(n: number | null | undefined) {
  if (n == null) return "—";
  const abs = Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  return `${n < 0 ? "−" : ""}৳${abs}`;
}

export function qty(n: number | null | undefined) {
  if (n == null) return "—";
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/** Today in Bangladesh (UTC+6), as yyyy-mm-dd. */
export function todayBD() {
  return new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 10);
}
