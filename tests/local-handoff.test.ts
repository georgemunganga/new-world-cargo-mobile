import { describe, it, expect } from "vitest";
import { localHandoff } from "../src/domain/booking/local-handoff";
import {
  bookingRouteReady,
  bookingIssues,
} from "../src/domain/booking/booking-validation";
import type { IntercityBookingDraft, Address } from "../src/domain/cargo";
const pickup = {
  latitude: -15.42,
  longitude: 28.29,
  city: "Lusaka",
  area: "CBD",
  detail: "Cairo Road",
};
const nearby = {
  ...pickup,
  longitude: 28.68,
  city: "Chongwe",
  area: "Chongwe",
  detail: "Great East Road",
};
function route(to: Address): IntercityBookingDraft {
  return {
    service: "intercity",
    originAddress: pickup,
    originCity: pickup.city,
    originLatitude: pickup.latitude,
    originLongitude: pickup.longitude,
    destinationAddress: to,
    destinationCity: to.city,
    destinationBranchId: to.branchId,
    destinationLatitude: to.latitude,
    destinationLongitude: to.longitude,
    fulfilment: to.branchId ? "collection" : "door_delivery",
    schedule: "next_available",
    sender: { name: "Sender", phone: "0971000000" },
    receiver: { name: "Receiver", phone: "0971000001" },
    cargoDescription: "Books",
    quantity: 2,
    cargoPhotos: [],
    cargoItems: [],
  };
}
describe("city-to-city handoff", () => {
  it("blocks City-to-City even if two local pins have different district names", () => {
    const d = route(nearby);
    expect(bookingRouteReady("intercity", d)).toBe(false);
    expect(bookingIssues("intercity", d)[0].message).toContain(
      "Local Delivery",
    );
    const patch = localHandoff(d);
    expect(patch).toMatchObject({
      pickup,
      destination: nearby,
      receiver: d.receiver,
      sender: d.sender,
      cargoDescription: "Books",
      quantity: 2,
      cargoPhotos: [],
      cargoItems: [],
    });
    expect(bookingRouteReady("local", patch)).toBe(true);
    for (const field of ["schedule", "quote", "service", "fulfilment"])
      expect(patch).not.toHaveProperty(field);
  });
  it("does not transfer identical, incomplete or inconsistent locations", () => {
    expect(localHandoff(route(pickup))).toBeUndefined();
    expect(
      localHandoff(route({ ...nearby, latitude: undefined })),
    ).toBeUndefined();
    expect(
      localHandoff({ ...route(nearby), originLatitude: -15 }),
    ).toBeUndefined();
  });
  it("keeps longer trips even with the same city label", () => {
    const d = route({ ...pickup, longitude: 29.01 });
    expect(bookingRouteReady("intercity", d)).toBe(true);
    expect(localHandoff(d)).toBeUndefined();
  });
  it("requires a delivery address in place of branch collection", () => {
    const patch = localHandoff(route({ ...nearby, branchId: "42" }));
    expect(patch?.pickup).toEqual(pickup);
    expect(patch?.destination).toBeUndefined();
  });
});
