import { expect, it } from "vitest";
import { intercityJourney } from "../src/domain/tracking/intercity-journey";
import type { Shipment } from "../src/domain/cargo";
const order = {
  id: "booking-1",
  service: "intercity",
  status: "pending",
  statusLabel: "Awaiting review",
} as Shipment;
it("keeps review separate from dispatch", () => {
  expect(intercityJourney(order)).toMatchObject({
    title: "Order received",
    index: 0,
  });
  expect(intercityJourney(order, "searching").title).toBe("Finding a courier");
  expect(intercityJourney(order, "timed_out").index).toBe(0);
});
it("tracks the pickup, driver handover and final delivery separately", () => {
  const shipment = { ...order, id: "25" };
  for (const [phase, index] of [
    ["assigned", 1],
    ["collected", 2],
    ["handover", 2],
    ["in_transit", 3],
    ["awaiting_customer", 3],
  ] as const)
    expect(intercityJourney(shipment, phase).index).toBe(index);
  expect(
    intercityJourney({
      ...shipment,
      status: "at_destination",
      statusLabel: "At destination",
    }).index,
  ).toBe(3);
  expect(
    intercityJourney({ ...shipment, status: "delivered" }, "in_transit").index,
  ).toBe(4);
  for (const status of ["delayed", "cancelled", "failed"] as const)
    expect(
      intercityJourney({ ...shipment, status }, "assigned").index,
    ).toBeNull();
});
