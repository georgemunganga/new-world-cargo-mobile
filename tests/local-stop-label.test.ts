import { it, expect } from "vitest";
import { localStopLabel } from "../src/features/booking/local-stop-label";
it("retains a named place when Google returns a plus code", () => {
  const address = {
    label: "Arcades Shopping Mall",
    detail: "J858+GXR, Lusaka, Zambia",
  };
  expect(localStopLabel(address)).toBe(address.label);
  expect(localStopLabel(address, true)).toContain(address.detail);
  expect(localStopLabel(address, true)).toContain(address.label);
});
it("does not duplicate a saved label or lose an unnamed pin", () => {
  expect(
    localStopLabel({ label: "Office", detail: "Office, Roma" }, true),
  ).toBe("Office, Roma");
  expect(localStopLabel({ detail: "Selected pin" })).toBe("Selected pin");
  expect(localStopLabel()).toBe("");
});
