import { expect, it } from "vitest";
import {
  deliveryStages,
  searchDetail,
  searchClock,
  currentStage,
} from "../src/domain/tracking/delivery-stages";
it("only pulses for a current offer on this shipment", () => {
  const rows = deliveryStages([
    { shipmentId: "23", stage: "searching", expiresAt: 10 },
  ]);
  expect(currentStage(rows, "23", 9000)?.searching).toBe(true);
  expect(currentStage(rows, "23", 10000)).toMatchObject({
    phase: "timed_out",
    searching: false,
  });
  expect(currentStage(rows, "24", 9000)).toBeUndefined();
  expect(
    deliveryStages([
      { shipmentId: "23", stage: "searching" },
      { shipmentId: "1", stage: "declined" },
    ]),
  ).toEqual([]);
});
it("does not animate after acceptance", () => {
  for (const stage of [
    "assigned",
    "collected",
    "handover",
    "in_transit",
    "awaiting_customer",
  ]) {
    expect(
      currentStage(deliveryStages([{ shipmentId: "1", stage }]), "1")
        ?.searching,
    ).toBe(false);
  }
});

import { mapPortalShipment } from "../src/infrastructure/laravel/portal-shipment-contract";
it("retains booked pins when the customer opens tracking again", () => {
  const row = mapPortalShipment({
    id: "booking-3",
    origin: "Roma",
    destination: "Arcades",
    routePoints: {
      pickup: { latitude: -15.36, longitude: 28.32 },
      destination: { latitude: -15.4, longitude: 28.3 },
    },
  });
  expect(row.origin).toMatchObject({ city: "Roma", latitude: -15.36 });
  expect(row.destination.longitude).toBe(28.3);
});

it("distinguishes a paid search from a pending booking and stops at expiry", () => {
  const rows = deliveryStages([
    { shipmentId: "8", stage: "matching", expiresAt: 125 },
  ]);
  expect(currentStage(rows, "booking-8", 1000)).toBeUndefined();
  expect(currentStage(rows, "8", 1000)?.searching).toBe(true);
  expect(searchClock(undefined, 125, 1000).time).toContain("2:04");
  expect(searchClock(undefined, 125, 124999).time).toContain("0:01");
  expect(currentStage(rows, "8", 125000)).toMatchObject({
    phase: "timed_out",
    searching: false,
  });
  expect(
    currentStage(deliveryStages([{ shipmentId: "8", stage: "timed_out" }]), "8")
      ?.searching,
  ).toBe(false);
  expect(
    deliveryStages([{ shipmentId: "8", stage: "matching", expiresAt: null }]),
  ).toEqual([]);
  expect(searchDetail("assigned")).toBeUndefined();
});

it("resumes the server countdown without restarting or inventing progress", () => {
  const stage = currentStage(
    deliveryStages([
      { shipmentId: "2", stage: "matching", startedAt: 100, expiresAt: 220 },
    ]),
    "2",
    160000,
  )!;
  expect(searchClock(stage.startedAt, stage.expiresAt!, 160000)).toEqual({
    time: "1:00",
    fraction: 0.5,
  });
  expect(searchClock(100, 220, 98000).fraction).toBe(1);
  expect(searchClock(100, 220, 221000)).toEqual({ time: "0:00", fraction: 0 });
  for (const start of [undefined, null, 0, 220, 250, NaN])
    expect(searchClock(start, 220, 160000).fraction).toBeUndefined();
});

import { deliveryMilestone } from "../src/domain/tracking/delivery-stages";
it("shows confirmed progress only, including after a search expires", () => {
  expect(deliveryMilestone("pending", "timed_out")).toBe(0);
  expect(deliveryMilestone("pending", "assigned")).toBe(1);
  expect(deliveryMilestone("picked_up", "handover")).toBe(2);
  expect(deliveryMilestone("in_transit", "assigned")).toBe(3);
  expect(deliveryMilestone("delivered")).toBe(4);
  expect(deliveryMilestone("cancelled")).toBeNull();
});
