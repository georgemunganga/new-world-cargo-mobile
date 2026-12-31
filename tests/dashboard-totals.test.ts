import { expect, it, vi } from "vitest";
import { apiClient } from "@/src/infrastructure/api/client";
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

it("never projects operator matching GPS or lease data into customer tracking", async () => {
  const privateMatching = { consentId: "fixture", latitude: -15.38, longitude: 28.31 };
  const request = vi.spyOn(apiClient, "get").mockResolvedValue({
    data: {
      ...page,
      matching: privateMatching,
      locationAssignments: [
        { id: 19, shipmentId: 10, state: "assigned", matching: privateMatching },
        { id: 20, shipmentId: 11, state: "driver_offer", matching: privateMatching },
      ],
      awaitingConfirmation: [],
    },
  });
  try {
    const result = await customerDashboardQuery("1").queryFn();
    expect(request).toHaveBeenCalledWith("/api/v1/mobile/customer/dashboard");
    expect(result.stops).toEqual([{ id: 19, shipmentId: 10, state: "assigned" }]);
    expect(JSON.stringify(result)).not.toMatch(/consentId|latitude|longitude|matching/);
  } finally {
    request.mockRestore();
  }
});
