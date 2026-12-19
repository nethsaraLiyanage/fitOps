import { afterEach, describe, expect, it } from "vitest";
import { formatGymTime, gymDayKey, gymMonthKey, gymParts, setGymTimeZone } from "./gym-time";

describe("gym time", () => {
  afterEach(() => setGymTimeZone(undefined));

  // 20:00 UTC on 2 Sep is 01:30 on 3 Sep in Colombo (UTC+5:30).
  const lateUtc = new Date("2026-09-02T20:00:00Z");

  it("reads the date in the gym's zone, not the browser's", () => {
    setGymTimeZone("Asia/Colombo");
    expect(gymDayKey(lateUtc)).toBe("2026-09-03");
    expect(gymParts(lateUtc)).toMatchObject({ hour: 1, minute: 30, weekday: 3 }); // a Thursday

    setGymTimeZone("UTC");
    expect(gymDayKey(lateUtc)).toBe("2026-09-02");
  });

  it("formats clock times in the gym's zone", () => {
    setGymTimeZone("Asia/Colombo");
    expect(formatGymTime(lateUtc.toISOString())).toBe("01:30 AM");
  });

  it("steps back across a year boundary", () => {
    setGymTimeZone("UTC");
    const january = new Date("2027-01-15T12:00:00Z");
    expect([0, 1, 2].map((back) => gymMonthKey(january, back))).toEqual(["2027-01", "2026-12", "2026-11"]);
  });
});
