import { it, expect, vi } from "vitest";
import { apiClient } from "@/src/infrastructure/api/client";
import {
  openOrders,
  readOrderPages,
} from "@/src/infrastructure/laravel/current-orders";
vi.mock("@/src/infrastructure/api/client", () => ({
  apiClient: { get: vi.fn() },
}));
it("keeps unlinked open requests and all active shipment stages, even older ones", () => {
  const requests = [
    "pending",
    "booking_confirmed",
    "cancelled",
    "draft",
    "pending",
  ].map((status, i) => ({
    id: "booking-" + (i + 1),
    bookingId: String(i + 1),
    status,
    shipmentId: i === 4 ? "5" : null,
  }));
  const shipments = [
    "delivered",
    "failed",
    "cancelled",
    "pending",
    "in_transit",
    "pickup_scheduled",
    "out_for_delivery",
    "delayed",
    "at_destination",
    "picked_up",
  ].map((status, i) => ({
    id: String(i + 1),
    status,
    updatedAt: "2025-01-01",
  }));
  const result = openOrders(requests, [...shipments, ...shipments]);
  expect(result.map((row) => row.id)).toEqual([
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "booking-1",
    "booking-2",
  ]);
});
it("never revives a closed shipment through its original request", () => {
  expect(
    openOrders(
      [
        {
          id: "booking-4",
          bookingId: "4",
          status: "booking_confirmed",
          shipmentId: "15",
        },
      ],
      [{ id: "15", status: "delivered" }],
    ),
  ).toEqual([]);
});
it("reads all pages and rejects repeating cursors", async () => {
  const get = vi.mocked(apiClient.get);
  get
    .mockResolvedValueOnce({ data: [{ id: "1" }], meta: { nextCursor: "a+b" } })
    .mockResolvedValueOnce({ data: [{ id: "2" }] });
  expect(await readOrderPages("/orders")).toHaveLength(2);
  expect(get.mock.calls[1][0]).toContain("cursor=a%2Bb");
  get.mockResolvedValue({ data: [], meta: { nextCursor: "same" } });
  await expect(readOrderPages("/orders")).rejects.toThrow(/cursor/);
});
