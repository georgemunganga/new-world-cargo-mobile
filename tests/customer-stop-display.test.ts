import { it, expect } from "vitest";
import { localStopLabel } from "../src/features/booking/local-stop-label";
it("collapses repeated city fields without editing the original booking", () => {
  const point = { detail: "Current location, Lusaka, lusaka, Lusaka" };
  expect(localStopLabel(point)).toBe("Current location, Lusaka");
  expect(point.detail).toBe("Current location, Lusaka, lusaka, Lusaka");
});
