import { it, expect } from "vitest";
import { shipmentPaymentAction as action } from "../src/domain/shipment-payment";
const amount = { currency: "ZMW", amountMinor: 12600 };
const zero = { ...amount, amountMinor: 0 };
const balance = {
  status: "Unpaid",
  invoiceId: "27",
  remaining: amount,
  total: amount,
  paid: zero,
};
const checkout = { invoiceId: "27", amount, methods: ["mobile-money"] };
it("requires a current matching checkout for payment", () => {
  expect(action(balance)).toBe("review");
  expect(action(balance, checkout)).toBe("pay");
  expect(action(balance, { ...checkout, methods: [] })).toBe("branch");
  expect(action(balance, { ...checkout, invoiceId: "28" })).toBe("unavailable");
  expect(
    action(balance, { ...checkout, amount: { ...amount, amountMinor: 100 } }),
  ).toBe("unavailable");
  expect(action({ ...balance, invoiceId: "booking-3" })).toBe("unavailable");
});
it("does not request money from a quote or a settled shipment", () => {
  expect(action({ ...balance, invoiceId: null })).toBe("pending");
  expect(
    action({ ...balance, invoiceId: null, canPrepareCheckout: true }),
  ).toBe("prepare");
  expect(
    action({ ...balance, status: "Paid", remaining: zero, paid: amount }),
  ).toBe("receipt");
  expect(action({ ...balance, status: "Refunded", remaining: zero })).toBe(
    "refunded",
  );
});
it("keeps partial and foreign currency bills out of full mobile collection", () => {
  expect(
    action(
      {
        ...balance,
        paid: { ...amount, amountMinor: 600 },
        remaining: { ...amount, amountMinor: 12000 },
      },
      checkout,
    ),
  ).toBe("branch");
  const usd = { ...amount, currency: "USD" };
  expect(
    action({
      ...balance,
      total: usd,
      paid: { ...zero, currency: "USD" },
      remaining: usd,
    }),
  ).toBe("branch");
});
