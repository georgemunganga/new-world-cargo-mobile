import { it, expect } from "vitest";
import { nextShipmentStep } from "../src/domain/tracking/next-shipment-step";
import { bookingQuoteRequestFromDraft } from "../src/infrastructure/laravel/booking-pricing";
import { cargoIssues } from "../src/domain/booking/booking-validation";
const item = {
  id: "1",
  quantity: 3,
  name: "Box",
  lengthCm: 50,
  widthCm: 20,
  heightCm: 40,
  weight: 2.5,
};
it("prices dimensions per package and multiplies by quantity", () => {
  const { cargo } = bookingQuoteRequestFromDraft("import", {
    cargoItems: [item],
  });
  expect(cargo.totalVolume).toBeCloseTo(0.12);
  expect(cargo.totalWeight).toBe(7.5);
});
it("never quotes incomplete dimensions or partial weights", () => {
  expect(cargoIssues([{ ...item, widthCm: undefined }]).length).toBeGreaterThan(
    0,
  );
  expect(
    cargoIssues([item, { ...item, id: "2", weight: undefined }]).length,
  ).toBeGreaterThan(0);
  expect(
    cargoIssues([{ ...item, heightCm: 100000, quantity: 100000 }]).length,
  ).toBeGreaterThan(0);
  expect(cargoIssues([{ id: "1", name: "Box", quantity: 1 }])).toEqual([]);
});
it("gives service-specific instructions without inventing progress", () => {
  const booking = {
    id: "booking-1",
    service: "import",
    status: "pending",
  } as const;
  expect(nextShipmentStep(booking)).toContain("warehouse");
  expect(nextShipmentStep({ ...booking, service: "intercity" })).toContain(
    "pickup",
  );
  expect(nextShipmentStep({ ...booking, status: "delivered" })).toBeUndefined();
  expect(nextShipmentStep({ ...booking, status: "cancelled" })).toBeUndefined();
});
