import { expect, it } from "vitest";
import { customStopLabel } from "../src/features/booking/local-stop-label";

it("shows manual address context without repeating the city", () => {
  const point = { detail: "Gate 2", area: "Roma", city: "Lusaka" };
  expect(customStopLabel(point)).toBe("Gate 2, Roma, Lusaka");
  expect(customStopLabel({...point,detail:"Gate 2, Roma, Lusaka"})).toBe("Gate 2, Roma, Lusaka");
});
