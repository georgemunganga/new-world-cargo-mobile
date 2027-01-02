import { invoiceCheckoutState } from "../src/domain/shipment-payment";
import { it, expect } from "vitest";
import {
  linkedBill,
  shipmentPaymentAction as action,
} from "../src/domain/shipment-payment";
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

it("links only a unique customer bill and never authorizes collection from the list", () => {
  const bill = {
    shipmentId: "31",
    id: "23",
    status: "paid" as const,
    amount: {
      currencyCode: "ZMW" as const,
      formatted: "ZMW 39.64",
      amount: 39.64,
    },
  };
  expect(linkedBill("31", [bill])?.action).toBe("receipt");
  expect(linkedBill("31", [{ ...bill, status: "unpaid" }])?.action).toBe(
    "bill",
  );
  expect(linkedBill("31", [bill, { ...bill, id: "24" }])).toBeUndefined();
  expect(linkedBill("23", [bill])).toBeUndefined();
  expect(
    linkedBill("31", [{ ...bill, shipmentId: undefined }]),
  ).toBeUndefined();
});

it("checks the Bills entry point against the same server amount and payment method", () => {
  expect(invoiceCheckoutState("27", "ZMW", 126, checkout)).toBe("pay");
  expect(
    invoiceCheckoutState("27", "ZMW", 126, { ...checkout, methods: [] }),
  ).toBe("branch");
  expect(invoiceCheckoutState("27", "ZMW", 125, checkout)).toBe("unavailable");
  expect(
    invoiceCheckoutState("27", "USD", 126, {
      ...checkout,
      amount: { ...amount, currency: "USD" },
    }),
  ).toBe("branch");
});
