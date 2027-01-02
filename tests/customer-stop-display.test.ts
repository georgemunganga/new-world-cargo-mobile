import { it, expect } from "vitest";
import {
  localStopLabel,
  orderStopLabel,
} from "../src/features/booking/local-stop-label";
it("collapses repeated city fields without editing the original booking", () => {
  const point = { detail: "Current location, Lusaka, lusaka, Lusaka" };
  expect(localStopLabel(point)).toBe("Current location, Lusaka");
  expect(point.detail).toBe("Current location, Lusaka, lusaka, Lusaka");
});

it("shows each order stop once and keeps a separate area", () => {
  expect(
    orderStopLabel({
      detail: "Current location, Lusaka, Lusaka",
      area: "Current location, Lusaka, Lusaka",
    }),
  ).toBe("Current location, Lusaka");
  expect(
    orderStopLabel({
      detail: "Home \u00b7 Cairo Road, Cairo Road",
      area: "Cairo Road, Lusaka",
    }),
  ).toBe("Home \u00b7 Cairo Road, Lusaka");
  expect(orderStopLabel({ detail: "Plot 7", area: "Woodlands" })).toBe(
    "Plot 7, Woodlands",
  );
});

it("cleans repeated tracking labels while preserving the saved place name", () => {
  expect(
    localStopLabel({
      label: "Longacres, Lusaka, Longacres, Lusaka",
      detail: "",
    }),
  ).toBe("Longacres, Lusaka");
  expect(
    localStopLabel({ detail: "Home \u00b7 Cairo Road, Cairo Road, Lusaka" }),
  ).toBe("Home \u00b7 Cairo Road, Lusaka");
});
