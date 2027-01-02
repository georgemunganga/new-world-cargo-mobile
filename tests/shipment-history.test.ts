import { expect, it, vi } from "vitest";
import {
  shipmentHistory,
  filterHistory,
} from "../src/features/tracking/shipment-history";
vi.mock("@/src/infrastructure/api/client", () => ({ apiClient: {} }));
const pending = {
  id: "booking-2",
  bookingId: "2",
  reference: "REF-42",
  service: "intercity" as const,
  packageName: "Shoes",
  destination: "Kitwe",
  status: "pending",
  updatedAt: "2027-01-02",
};
const confirmed = {
  id: "9",
  trackingNumber: "TRK-99",
  status: "delivered",
  updatedAt: "2027-01-01",
};
it("keeps a single card with the original category and reference after conversion", () => {
  const rows = shipmentHistory(
    [{ ...pending, shipmentId: "9" }],
    [confirmed, confirmed],
  );
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    path: "/shipments/9",
    category: { label: "City-to-City" },
    shipment: { reference: "TRK-99", title: "Shoes" },
  });
  for (const query of ["REF-42", "TRK-99", "city to city", "Shoes"])
    expect(filterHistory(rows, "delivered", query)).toHaveLength(1);
  expect(filterHistory(rows, "active", "")).toHaveLength(0);
});
it("keeps the booking visible during partial refresh and resolves matching tracking codes", () => {
  expect(shipmentHistory([{ ...pending, shipmentId: "9" }], [])[0].path).toBe(
    "/shipments/booking-2",
  );
  expect(
    shipmentHistory([{ ...pending, trackingNumber: "TRK-99" }], [confirmed]),
  ).toHaveLength(1);
});
it("sorts and filters one history across services without showing drafts", () => {
  const rows = shipmentHistory(
    [
      pending,
      {
        ...pending,
        id: "booking-3",
        bookingId: "3",
        service: "custom",
        status: "cancelled",
        updatedAt: "2027-01-03",
      },
      {
        ...pending,
        id: "booking-4",
        bookingId: "4",
        service: "local",
        updatedAt: "2027-01-04",
      },
      { ...pending, id: "booking-5", bookingId: "5", status: "draft" },
    ],
    [{ ...confirmed, service: "import" }],
  );
  expect(rows.map((x) => x.category.label)).toEqual([
    "Local Delivery",
    "Custom Request",
    "City-to-City",
    "International Import",
  ]);
  expect(rows.map((x) => x.path)).toEqual([
    "/tracking/booking-4",
    "/shipments/booking-3",
    "/shipments/booking-2",
    "/shipments/9",
  ]);
  expect(filterHistory(rows, "active", "Kitwe")).toHaveLength(2);
  expect(filterHistory(rows, "delivered", "")).toHaveLength(1);
});
