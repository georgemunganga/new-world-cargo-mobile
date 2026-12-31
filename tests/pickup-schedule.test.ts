import { expect, it } from "vitest";
import {
  isPickupTimeValid,
  localPickupScheduleSelection,
} from "../lib/pickup-schedule";
it("accepts the current minute and future dates, rejecting earlier times", () => {
  const now = Date.parse("2026-09-15T08:30:25+02:00");
  expect(isPickupTimeValid("2026-09-15T08:30:00+02:00", now)).toBe(true);
  expect(isPickupTimeValid("2026-09-16T08:30:00+02:00", now)).toBe(true);
  expect(isPickupTimeValid("2026-09-15T08:29:59+02:00", now)).toBe(false);
  expect(isPickupTimeValid("invalid", now)).toBe(false);
  expect(isPickupTimeValid(undefined, now)).toBe(false);
});

it("keeps Later today reachable in the schedule model and preserves chosen future times", () => {
  expect(localPickupScheduleSelection("later_today")).toEqual({
    schedule: "later_today",
    scheduledAt: undefined,
  });
  expect(localPickupScheduleSelection("as_soon_as_possible")).toEqual({
    schedule: "as_soon_as_possible",
    scheduledAt: undefined,
  });
  expect(
    localPickupScheduleSelection("scheduled", "2026-09-16T10:00:00.000Z"),
  ).toEqual({
    schedule: "scheduled",
    scheduledAt: "2026-09-16T10:00:00.000Z",
  });
});
