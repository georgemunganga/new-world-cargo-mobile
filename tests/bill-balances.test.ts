import { expect, it } from "vitest";
import { billingDate, outstandingByCurrency } from "../src/domain/billing";
const bill = (currencyCode?: string, amountValue = 10) => ({
  currencyCode,
  amountValue,
  status: "unpaid" as const,
});
it("keeps unpaid totals separate and ignores settled invoices", () => {
  expect(
    outstandingByCurrency([
      bill("ZMW"),
      bill("USD", 7),
      bill("zmw", 11),
      { ...bill("EUR"), status: "paid" },
    ]),
  ).toEqual([
    { currency: "ZMW", amount: 21 },
    { currency: "USD", amount: 7 },
  ]);
});
it("does not guess the currency or present a partial balance", () => {
  expect(outstandingByCurrency([bill("ZMW"), bill()])).toBeNull();
  expect(outstandingByCurrency([bill("USD", NaN)])).toBeNull();
  expect(outstandingByCurrency([])).toEqual([]);
});

it("shows the recorded billing date without leaking timestamps", () => {
  expect(billingDate("2026-10-04T00:10:30+02:00")).toMatch(/^4 Oct 2026$/);
  expect(billingDate(undefined)).toBe("");
  expect(billingDate("Just now")).toBe("Just now");
  expect(billingDate("2026-02-31")).toBe("");
});
