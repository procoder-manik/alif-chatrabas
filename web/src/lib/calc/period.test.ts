import { describe, expect, it } from "vitest";
import fixture from "./__fixtures__/excel-sample.json";
import { balanceStatus, computePeriod, pgRound, type PeriodInput } from "./period";

describe("computePeriod — Excel golden sample", () => {
  const result = computePeriod(fixture.input as PeriodInput);

  it("matches the month totals", () => {
    expect(result.mealRate).toBe(fixture.expected.mealRate);
    expect(result.totalMeals).toBe(fixture.expected.totalMeals);
    expect(result.totalMarket).toBe(fixture.expected.totalMarket);
    expect(result.extraPerMember).toBe(fixture.expected.extraPerMember);
    expect(result.memberCount).toBe(fixture.expected.memberCount);
  });

  it.each(Object.entries(fixture.expected.members))("matches every number for %s", (name, exp) => {
    const got = result.members.find((m) => m.name === name)!;
    for (const [key, value] of Object.entries(exp)) {
      expect(got[key as keyof typeof got], key).toBeCloseTo(value as number, 2);
    }
  });
});

describe("rules", () => {
  const member = (over: Partial<PeriodInput["members"][number]> = {}) => ({
    id: "a", name: "A", fullMonth: true, opening: 0, riceOpening: 0, meals: 0, guestMeals: 0,
    riceCount: 0, deposits: 0, riceDeposits: 0, fines: 0, roomRent: 0, otherCharges: 0,
    adjustments: 0, riceAdjustments: 0, ...over,
  });
  const rules = { minBillableMeals: 14, guestMealSurcharge: 5 };

  it("bills at least 14 meals for a full-month member, actual meals otherwise", () => {
    const r = computePeriod({
      rules, marketTotal: 2800, extraTotal: 0, riceUsedPots: null,
      members: [member({ id: "a", name: "A", meals: 5 }), member({ id: "b", name: "B", meals: 5, fullMonth: false })],
    });
    expect(r.members.map((m) => m.billableMeals)).toEqual([14, 5]);
    expect(r.mealRate).toBe(147.37); // 2800 / 19
  });

  it("charges guest meals at rate + surcharge", () => {
    const r = computePeriod({
      rules, marketTotal: 900, extraTotal: 0, riceUsedPots: null,
      members: [member({ meals: 16, guestMeals: 2 })],
    });
    expect(r.mealRate).toBe(50); // 900 / 18
    expect(r.members[0].guestCost).toBe(110);
  });

  it("rounds like Postgres (half away from zero)", () => {
    expect(pgRound(2.5)).toBe(3);
    expect(pgRound(-2.5)).toBe(-3);
    expect(pgRound(44.465, 2)).toBe(44.47);
  });

  it("words balances as পাবে / দিবে", () => {
    expect(balanceStatus(10).bn).toBe("পাবে");
    expect(balanceStatus(-1).bn).toBe("দিবে");
    expect(balanceStatus(0).bn).toBe("সমান");
  });
});
