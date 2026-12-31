import { describe, expect, it } from "vitest";
import {
  calculateCustomerOutstandingBalance,
  calculateDisplayOutstandingBalance,
  displayInvoiceFromCustomerInvoice,
  filterCustomerInvoices,
  filterDisplayInvoices,
  invoiceReminderLabel,
  invoiceStatusPresentation,
  isInvoicePayable,
  type CustomerInvoice,
} from "../lib/domain/billing";
import { mapLaravelInvoice } from "../lib/adapters/laravel/laravel-billing-adapter";

const invoices: CustomerInvoice[] = [
  {
    id: "inv-1",
    reference: "INV-1",
    shipmentCode: "EXP-LUN10001",
    description: "Sea freight",
    shipmentLabel: "LUN100TH container",
    route: "China to Lusaka",
    status: "unpaid",
    amount: { amount: 405.9, currencyCode: "USD", formatted: "$405.90" },
    lineItems: [{ label: "Freight", amount: { amount: 405.9, currencyCode: "USD", formatted: "$405.90" } }],
  },
  {
    id: "inv-2",
    reference: "INV-2",
    shipmentCode: "LE1952-A",
    description: "Air freight",
    shipmentLabel: "Airport parcel",
    route: "Dubai to Lusaka",
    status: "paid",
    amount: { amount: 120, currencyCode: "USD", formatted: "$120.00" },
    lineItems: [{ label: "Freight", amount: { amount: 120, currencyCode: "USD", formatted: "$120.00" } }],
  },
];

const statusInvoices = [
  { ...invoices[0], status: "overdue" as const, amount: { ...invoices[0].amount, amount: 20 } },
  { ...invoices[0], id: "cancelled", status: "cancelled" as const, amount: { ...invoices[0].amount, amount: 30 } },
  { ...invoices[0], id: "disputed", status: "disputed" as const, amount: { ...invoices[0].amount, amount: 40 } },
  { ...invoices[0], id: "refunded", status: "refunded" as const, amount: { ...invoices[0].amount, amount: 50 } },
  { ...invoices[0], id: "future", status: "awaiting_approval", amount: { ...invoices[0].amount, amount: 60 } },
];

describe("mobile billing domain", () => {
  it("totals outstanding invoices without converting their display currency", () => {
    expect(calculateCustomerOutstandingBalance(invoices)).toBe(405.9);
  });

  it("filters invoices by status and customer-recognizable shipment text", () => {
    expect(filterCustomerInvoices(invoices, "lun100th", "all")).toHaveLength(1);
    expect(filterCustomerInvoices(invoices, "lusaka", "paid")).toHaveLength(1);
    expect(filterCustomerInvoices(invoices, "EXP-LUN10001", "paid")).toHaveLength(0);
  });

  it("preserves mapped, display, and filtered invoice statuses", () => {
    for (const status of ["overdue", "cancelled", "disputed", "refunded", "awaiting_approval"]) {
      expect(mapLaravelInvoice({ id: status, status }).status).toBe(status);
    }
    expect(mapLaravelInvoice({ id: "normalized", status: " awaiting-review " }).status).toBe("awaiting-review");
    expect(mapLaravelInvoice({ id: "missing" }).status).toBe("unpaid");

    const display = statusInvoices.map((invoice) => displayInvoiceFromCustomerInvoice(invoice));
    expect(display.map((invoice) => invoice.status)).toEqual([
      "overdue", "cancelled", "disputed", "refunded", "awaiting_approval",
    ]);
    expect(filterDisplayInvoices(display, "", "unpaid").map((invoice) => invoice.status)).toEqual(["overdue"]);
    expect(filterDisplayInvoices(display, "", "all")).toHaveLength(5);
  });

  it("counts only unpaid and overdue as outstanding or payable", () => {
    const all = [...invoices, ...statusInvoices];
    expect(calculateCustomerOutstandingBalance(all)).toBeCloseTo(425.9);
    expect(calculateDisplayOutstandingBalance(all.map(displayInvoiceFromCustomerInvoice))).toBeCloseTo(425.9);
    expect(statusInvoices.map((invoice) => isInvoicePayable(invoice.status))).toEqual([
      true, false, false, false, false,
    ]);
  });

  it("uses truthful labels and suppresses reminders for terminal or unknown statuses", () => {
    expect(invoiceStatusPresentation("overdue")).toMatchObject({ label: "Overdue", tone: "warning" });
    expect(invoiceStatusPresentation("cancelled")).toMatchObject({ label: "Cancelled", tone: "neutral" });
    expect(invoiceStatusPresentation("disputed")).toMatchObject({ label: "Disputed", tone: "info" });
    expect(invoiceStatusPresentation("refunded")).toMatchObject({ label: "Refunded", tone: "neutral" });
    expect(invoiceStatusPresentation("awaiting_approval")).toMatchObject({ label: "Awaiting Approval", tone: "neutral" });
    expect(invoiceStatusPresentation("awaiting-review")).toMatchObject({ label: "Awaiting Review", tone: "neutral" });
    expect(invoiceReminderLabel({ status: "overdue", dueAt: "12 Oct" })).toBe("Overdue · was due 12 Oct");
    for (const status of ["cancelled", "disputed", "refunded", "awaiting_approval"]) {
      expect(invoiceReminderLabel({ status, dueAt: "12 Oct" })).toBeUndefined();
    }
  });
});
