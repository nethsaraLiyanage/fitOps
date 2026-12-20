import { toDayKey } from "../utils/time.js";

export type PaymentMethod = "Monthly" | "Annual";
export type PlanFees = Record<string, Record<PaymentMethod, number>>;

export const PLAN_FEES: PlanFees = {
  Basic: { Monthly: 3500, Annual: 38000 },
  Premium: { Monthly: 6500, Annual: 70000 },
};

export const feeFor = (plan: string, method: PaymentMethod): number => (PLAN_FEES[plan] ?? PLAN_FEES.Basic)[method];

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

export const currentPeriod = (method: PaymentMethod, from = new Date()) =>
  method === "Monthly" ? monthKey(from) : String(from.getFullYear());

/** Monthly members are shown (and owe for) this many months, newest first. Mirrors the client's payments.ts. */
export const MONTHLY_HISTORY_LENGTH = 3;

/**
 * The billing periods currently on a member's account: the last three months for a monthly plan, the current
 * year for an annual one, never reaching back before the member joined. The members page and the CSV's
 * Outstanding column both use this list, so a month with no payment record counts as owed in both.
 */
export function billingPeriods(member: { paymentMethod: PaymentMethod; joined: string }, from = new Date()): string[] {
  if (member.paymentMethod === "Annual") return [currentPeriod("Annual", from)];

  const joinedMonth = member.joined.slice(0, 7);
  return Array.from({ length: MONTHLY_HISTORY_LENGTH }, (_, i) =>
    monthKey(new Date(from.getFullYear(), from.getMonth() - i, 1)),
  ).filter((period, i) => i === 0 || period >= joinedMonth);
}

/** The gym's calendar date, not UTC's (which lags Colombo by a day until 05:30). */
export const todayISO = () => toDayKey(new Date());
