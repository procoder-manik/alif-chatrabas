/**
 * Monthly accounts engine — TypeScript mirror of `compute_period()` in database/schema.sql.
 * Rules: docs/PRD.md §5. The database function is the source of truth; this copy is used
 * for instant previews in forms and is tested against the same Excel golden sample.
 */

export type Rules = {
  minBillableMeals: number; // 14
  guestMealSurcharge: number; // ৳5
};

export type MemberInput = {
  id: string;
  name: string;
  fullMonth: boolean; // present from the first to the last day of the month
  opening: number; // + credit, − owes
  riceOpening: number;
  meals: number; // own meals (lunch + night) for the month
  guestMeals: number;
  riceCount: number;
  deposits: number;
  riceDeposits: number;
  fines: number;
  roomRent: number;
  otherCharges: number;
  adjustments: number;
  riceAdjustments: number;
};

export type PeriodInput = {
  rules: Rules;
  marketTotal: number; // done/approved market days
  extraTotal: number; // shared expenses (not voided)
  riceUsedPots: number | null; // optional total rice cooked this month
  members: MemberInput[];
};

export type MemberResult = {
  id: string;
  name: string;
  opening: number;
  deposits: number;
  ownMeals: number;
  billableMeals: number;
  guestMeals: number;
  mealCost: number;
  guestCost: number;
  extraShare: number;
  fines: number;
  roomRent: number;
  otherCharges: number;
  adjustments: number;
  totalCost: number;
  closing: number;
  riceOpening: number;
  riceDeposit: number;
  riceUsed: number;
  riceClosing: number;
};

export type PeriodResult = {
  totalMarket: number;
  totalMeals: number;
  mealRate: number;
  totalExtra: number;
  memberCount: number;
  extraPerMember: number;
  ricePerCount: number;
  roundingDifference: number; // Σ meal & guest cost − market (shown, never hidden)
  members: MemberResult[];
};

/** Postgres round(): half away from zero. */
export function pgRound(value: number, digits = 0): number {
  const f = 10 ** digits;
  const v = Math.abs(value) * f;
  const r = Math.round(Number(v.toFixed(8)));
  return (Math.sign(value) * r) / f;
}

export function computePeriod(input: PeriodInput): PeriodResult {
  const { rules, members } = input;

  const base = members.map((m) => ({
    m,
    billable: m.fullMonth ? Math.max(m.meals, rules.minBillableMeals) : m.meals,
  }));

  const totalMeals = base.reduce((s, b) => s + b.billable + b.m.guestMeals, 0);
  const riceCount = members.reduce((s, m) => s + m.riceCount, 0);
  const memberCount = members.length;
  const mealRate = totalMeals > 0 ? pgRound(input.marketTotal / totalMeals, 2) : 0;
  const extraPerMember = memberCount > 0 ? pgRound(input.extraTotal / memberCount) : 0;
  const ricePerCount =
    input.riceUsedPots && input.riceUsedPots > 0 && riceCount > 0
      ? input.riceUsedPots / riceCount
      : 1;

  const results = base.map(({ m, billable }) => {
    const mealCost = pgRound(billable * mealRate);
    const guestCost = pgRound(m.guestMeals * (mealRate + rules.guestMealSurcharge));
    const totalCost = mealCost + guestCost + extraPerMember + m.fines + m.roomRent + m.otherCharges;
    const riceUsed = pgRound(m.riceCount * ricePerCount, 2);
    return {
      id: m.id,
      name: m.name,
      opening: m.opening,
      deposits: m.deposits,
      ownMeals: m.meals,
      billableMeals: billable,
      guestMeals: m.guestMeals,
      mealCost,
      guestCost,
      extraShare: extraPerMember,
      fines: m.fines,
      roomRent: m.roomRent,
      otherCharges: m.otherCharges,
      adjustments: m.adjustments,
      totalCost,
      closing: m.opening + m.deposits + m.adjustments - totalCost,
      riceOpening: m.riceOpening,
      riceDeposit: m.riceDeposits,
      riceUsed,
      riceClosing: m.riceOpening + m.riceDeposits + m.riceAdjustments - riceUsed,
    };
  });

  const charged = results.reduce((s, r) => s + r.mealCost + r.guestCost, 0);
  return {
    totalMarket: input.marketTotal,
    totalMeals,
    mealRate,
    totalExtra: input.extraTotal,
    memberCount,
    extraPerMember,
    ricePerCount,
    roundingDifference: charged - input.marketTotal,
    members: results.sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/** Balance wording used everywhere: + পাবে, − দিবে. */
export function balanceStatus(balance: number): { bn: string; en: string; tone: "credit" | "due" | "even" } {
  if (balance > 0) return { bn: "পাবে", en: "Refund", tone: "credit" };
  if (balance < 0) return { bn: "দিবে", en: "Due", tone: "due" };
  return { bn: "সমান", en: "Settled", tone: "even" };
}
