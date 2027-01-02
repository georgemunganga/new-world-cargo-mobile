import { expect, it } from "vitest";
import { customStopLabel } from "../src/features/booking/local-stop-label";

it("shows manual address context without repeating the city", () => {
  const point = { detail: "Gate 2", area: "Roma", city: "Lusaka" };
  expect(customStopLabel(point)).toBe("Gate 2, Roma, Lusaka");
  expect(customStopLabel({ ...point, detail: "Gate 2, Roma, Lusaka" })).toBe(
    "Gate 2, Roma, Lusaka",
  );
});

it("keeps formatted search and saved place labels intact", () => {
  const point = {
    city: "Kitwe",
    area: "Martindale",
    detail: "City Square, Kitwe, Zambia",
    label: "City Square",
    latitude: -12.8,
    longitude: 28.2,
  };
  expect(customStopLabel(point)).toBe(point.detail);
  expect(
    customStopLabel({
      city: "Lusaka",
      area: "Roma",
      detail: "Office \u00b7 Roma",
      label: "Office",
    }),
  ).toBe("Office \u00b7 Roma, Lusaka");
});

it("does not append city and country twice for branch collection", () => {
  expect(customStopLabel({
    branchId: "1",
    label: "Head Office",
    detail: "Shop 62, Lusaka, Zambia",
    area: "Lusaka, Zambia",
    city: "Lusaka",
  })).toBe("Head Office \u00b7 Shop 62, Lusaka, Zambia");
});
