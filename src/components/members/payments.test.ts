import { describe, expect, it } from "vitest";
import { feeFor, todayISO, visiblePayments } from "./payments";
import { TEST_PLAN_FEES } from "./member-data";

describe("visiblePayments", () => {
  const from = new Date(2026, 11, 19); // 19 Dec 2026

  it("doesn't show months before the member joined as owed", () => {
    const member = { plan: "Basic", paymentMethod: "Monthly" as const, payments: [], joined: "2026-11-20" };
    expect(visiblePayments(member, TEST_PLAN_FEES, from).map((p) => p.period)).toEqual(["2026-12", "2026-11"]);
  });

  it("always shows the current month, even for a member dated in the future", () => {
    const member = { plan: "Basic", paymentMethod: "Monthly" as const, payments: [], joined: "2027-01-05" };
    expect(visiblePayments(member, TEST_PLAN_FEES, from).map((p) => p.period)).toEqual(["2026-12"]);
  });
});

describe("feeFor", () => {
  it("returns 0 instead of throwing before the fee table has loaded", () => {
    expect(feeFor("Premium", "Monthly", {})).toBe(0);
  });
});

describe("todayISO", () => {
  it("uses the local calendar date", () => {
    expect(todayISO(new Date(2026, 8, 3, 1, 15))).toBe("2026-09-03");
  });
});
