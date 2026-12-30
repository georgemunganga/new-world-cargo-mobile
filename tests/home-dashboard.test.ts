import { MobileApiError } from "@/src/infrastructure/api/errors";
import { describe, expect, it } from "vitest";
import {
  recentShipments,
  accessDenied,
} from "@/src/features/home/recent-shipments";
describe("recent shipment counts", () => {
  it("distinguishes finished and active shipments", () => {
    expect(
      recentShipments([
        { status: "cancelled" },
        { status: "failed" },
        { status: "delivered" },
        { status: "out_for_delivery" },
        { status: "delayed" },
      ]),
    ).toEqual({ recent: 5, active: 2, delivered: 1 });
  });
  it("handles an empty page", () => {
    expect(recentShipments([])).toEqual({ recent: 0, active: 0, delivered: 0 });
  });
});

it("distinguishes denied access from a retryable network problem", () => {
  expect(accessDenied(new MobileApiError("FORBIDDEN", ""))).toBe(true);
  expect(accessDenied(new MobileApiError("UNKNOWN", "", { status: 403 }))).toBe(
    true,
  );
  expect(accessDenied(new MobileApiError("TIMEOUT", ""))).toBe(false);
  expect(accessDenied(null)).toBe(false);
});
