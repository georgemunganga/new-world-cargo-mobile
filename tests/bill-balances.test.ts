import { expect, it } from "vitest";
import { outstandingByCurrency } from "../src/domain/billing";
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
