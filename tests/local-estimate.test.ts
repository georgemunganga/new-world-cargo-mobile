import { it, expect } from "vitest";
import { localEstimateLabel } from "../src/features/booking/local-estimate";
const quote = {
  source: "server" as const,
  total: 0,
  currency: "ZMW",
  breakdown: {
    pricingStatus: "pending_operations_pricing",
    estimatedTotal: 52.5,
  },
};
it("distinguishes advisory pricing from a payable quote", () => {
  expect(localEstimateLabel(quote)).toBe("Est. K 52.50");
  expect(localEstimateLabel({ ...quote, total: 42 })).toBeUndefined();
  expect(localEstimateLabel({ ...quote, source: "fallback" })).toBeUndefined();
});
it("retains pending pricing for old or malformed responses", () => {
  for (const estimatedTotal of [0, -1, NaN, Infinity, undefined, "1"])
    expect(
      localEstimateLabel({
        ...quote,
        breakdown: { ...quote.breakdown, estimatedTotal },
      }),
    ).toBeUndefined();
});
