import { it, expect, vi } from "vitest";
import { supportOrders } from "../src/infrastructure/laravel/current-orders";
import { supportInput } from "../src/domain/support";
vi.mock("../src/infrastructure/api/client", () => ({ apiClient: {} }));
it("keeps cancelled orders and merges converted bookings into one shipment", () => {
  const booking = {
    id: "booking-3",
    bookingId: "3",
    status: "pending",
    shipmentId: "9",
  };
  const cancelled = {
    id: "booking-4",
    bookingId: "4",
    status: "cancelled",
    updatedAt: "2026-12-02",
  };
  const rows = supportOrders(
    [booking, cancelled],
    [{ id: "9", status: "delivered", updatedAt: "2026-12-01" }],
  );
  expect(rows.map((r) => r.id)).toEqual(["booking-4", "9"]);
  expect(rows[0].status).toBe("cancelled");
});
it("validates the customer's own message separately from the order number", () => {
  expect(supportInput("Payment", "   ", "LONG-TRACKING-NUMBER")).toBeNull();
  expect(supportInput("Payment", "  Missing receipt ", "OBR1")).toEqual({
    topic: "Payment",
    detail: "Missing receipt",
    shipmentReference: "OBR1",
  });
  expect(supportInput("Account", "My account issue")).not.toHaveProperty(
    "shipmentReference",
  );
});

import { mapSupportCase } from "../src/infrastructure/laravel/laravel-support-adapter";
it("keeps the order number when opening an existing request", () => {
  expect(
    mapSupportCase({ id: 9, shipmentNumber: "OBR1" }).shipmentReference,
  ).toBe("OBR1");
  expect(mapSupportCase({ id: 10 }).shipmentReference).toBeUndefined();
});
