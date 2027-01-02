import type { CustomerInvoice } from "./billing";

// A list can identify a bill, but never establishes a collectible balance.
export function linkedBill(
  id: string,
  invoices: Pick<CustomerInvoice, "shipmentId" | "id" | "status" | "amount">[],
) {
  const matches = invoices.filter((i) => i.shipmentId === id);
  const invoice = matches[0];
  if (
    !/^[1-9]\d*$/.test(id) ||
    matches.length !== 1 ||
    !invoice ||
    !/^[1-9]\d*$/.test(invoice.id)
  )
    return;
  const total = {
    currency: invoice.amount.currencyCode,
    amountMinor: Math.round(invoice.amount.amount * 100),
  };
  if (
    !Number.isSafeInteger(total.amountMinor) ||
    total.amountMinor <= 0 ||
    !/^[A-Z]{3}$/.test(total.currency)
  )
    return;
  return {
    action:
      invoice.status === "paid" ? ("receipt" as const) : ("bill" as const),
    balance: { invoiceId: invoice.id, total, status: invoice.status },
  };
}

type Money = { currency: string; amountMinor: number };
export type ShipmentBalance = {
  invoiceId?: string | null;
  status: string;
  remaining: Money;
  total: Money;
  paid: Money;
  canPrepareCheckout?: boolean;
};
export type PaymentReview = {
  invoiceId: string;
  amount: Money;
  methods: string[];
};
export function shipmentPaymentAction(
  balance: ShipmentBalance,
  review?: PaymentReview,
) {
  const { remaining, invoiceId, status, total, paid } = balance;
  const valid = (money: Money) =>
    money &&
    /^[A-Z]{3}$/.test(money.currency) &&
    Number.isSafeInteger(money.amountMinor) &&
    money.amountMinor >= 0;
  if (
    !valid(total) ||
    !valid(remaining) ||
    !valid(paid) ||
    total.currency !== remaining.currency ||
    paid.currency !== total.currency
  )
    return "unavailable";
  if (
    invoiceId != null &&
    (typeof invoiceId !== "string" || !/^[1-9]\d*$/.test(invoiceId))
  )
    return "unavailable";
  if (status === "Refunded") return "refunded";
  if (status === "Paid" && remaining.amountMinor === 0)
    return invoiceId ? "receipt" : "paid";
  if (!invoiceId && !balance.canPrepareCheckout) return "pending";
  if (remaining.amountMinor === 0) return "unavailable";
  if (
    status !== "Unpaid" ||
    paid.amountMinor !== 0 ||
    remaining.amountMinor !== total.amountMinor ||
    remaining.currency !== "ZMW"
  )
    return "branch";
  if (!invoiceId) return "prepare";
  if (!review) return "review";
  if (
    review.invoiceId !== invoiceId ||
    review.amount?.currency !== remaining.currency ||
    review.amount?.amountMinor !== remaining.amountMinor
  )
    return "unavailable";
  return Array.isArray(review.methods) &&
    review.methods.includes("mobile-money")
    ? "pay"
    : "branch";
}
