import { expect, it } from "vitest";
import {
  dashboardTotals,
  customerDashboardQuery,
} from "@/src/infrastructure/laravel/customer-dashboard";

const page = {
  shipments: 125,
  delivered: 61,
  pendingBookings: 54,
  unpaidInvoices: 0,
  awaitingConfirmation: [{ id: 8 }],
  locationAssignments: [{ id: 10 }],
};
it("uses complete totals without exposing assignment details", () => {
  expect(dashboardTotals(page)).toEqual({
    shipments: 125,
    delivered: 61,
    pendingBookings: 54,
    unpaidInvoices: 0,
    awaiting: 1,
  });
});
it("isolates cache keys by signed-in customer", () => {
  expect(customerDashboardQuery("1").queryKey).not.toEqual(
    customerDashboardQuery("2").queryKey,
  );
  expect(customerDashboardQuery().enabled).toBe(false);
});
it("rejects incomplete or inconsistent totals instead of reporting zero", () => {
  for (const data of [
    null,
    {},
    { ...page, delivered: 126 },
    { ...page, pendingBookings: -1 },
    { ...page, unpaidInvoices: "0" },
    { ...page, awaitingConfirmation: null },
  ])
    expect(() => dashboardTotals(data)).toThrow();
});
