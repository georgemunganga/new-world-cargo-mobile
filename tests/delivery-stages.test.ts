import { expect, it } from "vitest";
import {
  deliveryStages,
  currentStage,
} from "../src/domain/tracking/delivery-stages";
it("only pulses for a current offer on this shipment", () => {
  const rows = deliveryStages([
    { shipmentId: "23", stage: "searching", expiresAt: 10 },
  ]);
  expect(currentStage(rows, "23", 9000)?.searching).toBe(true);
  expect(currentStage(rows, "23", 10000)).toBeUndefined();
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
