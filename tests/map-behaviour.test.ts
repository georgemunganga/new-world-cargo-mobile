import { describe, it, expect } from "vitest";
import {
  mapBehaviour,
  deliveryMapModeForService,
} from "../src/domain/delivery-map";
import { getLiveTrackingHistory } from "../src/domain/tracking/live-tracking-history";
import { nextShipmentStep } from "../src/domain/tracking/next-shipment-step";
import { toUiShipment } from "../src/features/tracking/shipment-ui-mapper";

describe("Maps by surface and service", () => {
  for (const service of ["local", "intercity", "import", "custom"] as const) {
    it(
      service +
        " keeps browsing passive and limits live data to active domestic tracking",
      () => {
        expect(mapBehaviour(service, "snapshot")).toMatchObject({
          dispatch: false,
          requestCurrentLocation: false,
          showControls: false,
        });
        expect(mapBehaviour(service, "preview")).toMatchObject({
          dispatch: false,
          requestCurrentLocation: false,
        });
        expect(mapBehaviour(service, "picker")).toMatchObject({
          dispatch: false,
          requestCurrentLocation: service !== "import",
        });
        expect(mapBehaviour(service, "tracking")).toMatchObject({
          dispatch: service === "local" || service === "intercity",
          requestCurrentLocation: false,
        });
        expect(mapBehaviour(service, "tracking", true).dispatch).toBe(false);
        expect(deliveryMapModeForService(service) === "location-picker").toBe(
          service === "local",
        );
        expect(deliveryMapModeForService(service, true)).not.toBe(
          "location-picker",
        );
      },
    );
  }
  it("uses an overview for international pairs without dropping custom waypoints", () => {
    const origin = { latitude: 23, longitude: 113 },
      end = { latitude: -15, longitude: 28 };
    expect(mapBehaviour("import", "preview").routeMode).toBe("direct");
    expect(
      mapBehaviour("custom", "preview", false, [origin, end]).routeMode,
    ).toBe("direct");
    expect(
      mapBehaviour("custom", "preview", false, [origin, end, end]).routeMode,
    ).toBe("road");
  });
  it("preserves custom requests with no reported events", () => {
    const shipment = toUiShipment({
      id: "booking-1",
      code: "TEST",
      title: "Parcel",
      service: "custom",
      status: "pending",
      origin: { city: "Kitwe" },
      destination: { city: "Lusaka" },
    });
    expect(shipment.service).toBe("custom");
    expect(nextShipmentStep(shipment)).toContain("review");
    expect(getLiveTrackingHistory(shipment)).toEqual([]);
  });
});
