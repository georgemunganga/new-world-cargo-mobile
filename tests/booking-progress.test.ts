import { describe, expect, it } from "vitest";
import { isContactsReady, isLocalDeliveryReadyToReview, isRouteReady, nextBookingStep } from "../src/domain/booking/booking-progress";
import type { LocalDeliveryDraft } from "../src/domain/cargo";

const baseDraft: LocalDeliveryDraft = {
  service: "local",
  step: "route",
  pickup: { city: "Lusaka", area: "Longacres", detail: "Cairo Road", latitude:-15.40,longitude:28.30 },
  destination: { city: "Lusaka", area: "Roma", detail: "Great East Road", latitude:-15.38,longitude:28.32 },
  parcelCategory: "box",
  vehicle: "scooter",
  cargoItems: [{id:"1",name:"Box",quantity:1}],
  sender: { name: "Chanda", phone: "+260 971 000 000" },
  receiver: { name: "Amina", phone: "+260 977 000 000" },
  schedule: "as_soon_as_possible",
};

describe("Local Delivery booking flow", () => {
  it("uses a predictable booking-step order", () => {
    expect(nextBookingStep("route")).toBe("parcel");
    expect(nextBookingStep("contacts")).toBe("review");
    expect(nextBookingStep("review")).toBeNull();
  });

  it("requires both complete route endpoints", () => {
    expect(isRouteReady(baseDraft)).toBe(true);
    expect(isRouteReady({ ...baseDraft, destination: { city: "Lusaka", area: "", detail: "Great East Road" } })).toBe(false);
  });

  it("requires sender and receiver contacts before review", () => {
    expect(isContactsReady(baseDraft)).toBe(true);
    expect(isContactsReady({ ...baseDraft, receiver: { name: "Amina", phone: "" } })).toBe(false);
  });

  it("allows review only when the Local Delivery draft is complete", () => {
    expect(isLocalDeliveryReadyToReview(baseDraft)).toBe(true);
    expect(isLocalDeliveryReadyToReview({ ...baseDraft, cargoItems: [] })).toBe(false);
  });
});
