import { it, expect } from "vitest";
import { lanePrice } from "../src/features/booking/lane-price";
const pending = {
  source: "server" as const,
  total: 0,
  currency: "USD",
  formattedTotal: "Pending",
  breakdown: {
    pricingStatus: "pending_operations_pricing",
    estimatedTotal: 11.23,
  },
};
it("uses an advisory estimate without changing the payable total", () => {
  expect(lanePrice(pending, true).amount).toBe("Est. USD 11.23");
  expect(pending.total).toBe(0);
  expect(lanePrice({ ...pending, currency: "ZMW" }, false).amount).toBe(
    "Est. K 11.23",
  );
});
it("never relabels kwacha or displays zero as a USD price", () => {
  for (const q of [
    { ...pending, currency: "ZMW" },
    { ...pending, breakdown: { pricingStatus: "pending_operations_pricing" } },
    { ...pending, source: "fallback" as const },
  ]) {
    expect(lanePrice(q, true)).toMatchObject({
      amount: undefined,
      title: "Request a USD quote",
    });
  }
});
it("uses a verified USD quote and explains when rates change", () => {
  const price = lanePrice(
    {
      ...pending,
      total: 22.65,
      formattedTotal: "USD 22.65",
      breakdown: { pricingStatus: "priced" },
    },
    true,
  );
  expect(price.amount).toBe("USD 22.65");
  expect(price.note).toContain("before payment");
});
