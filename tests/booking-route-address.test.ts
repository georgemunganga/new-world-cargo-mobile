import { describe, expect, it } from "vitest";
import {
  fallbackLocalDeliveryCity,
  isWithinLocalDeliveryCity,
  routeAddressRestrictionMessage,
  savedPlaceAddressForLocalDelivery,
  typedLocalAddress,
} from "../lib/booking-route-address";

describe("booking route address recovery and geographic rules", () => {
  it("allows a typed Lusaka address without GPS after location failure", () => {
    const address = typedLocalAddress(
      "Plot 12, Roma, Lusaka",
      fallbackLocalDeliveryCity,
    );
    expect(address).toMatchObject({
      city: "Lusaka",
      area: "Plot 12, Roma, Lusaka",
      detail: "Plot 12, Roma, Lusaka",
    });
    expect(isWithinLocalDeliveryCity(address, fallbackLocalDeliveryCity)).toBe(
      true,
    );
  });

  it("does not infer that an unqualified or other-city typed address is within Lusaka", () => {
    expect(
      typedLocalAddress("Plot 12, Roma", fallbackLocalDeliveryCity),
    ).toBeUndefined();
    expect(
      typedLocalAddress("Kitwe, Copperbelt, Zambia", fallbackLocalDeliveryCity),
    ).toBeUndefined();
    expect(
      isWithinLocalDeliveryCity(
        { city: "Kitwe", area: "Town Centre", detail: "Kitwe" },
        fallbackLocalDeliveryCity,
      ),
    ).toBe(false);
  });

  it("applies the configured local-city coordinate guard and rejects missing/mismatched location data", () => {
    expect(
      isWithinLocalDeliveryCity(
        {
          city: "Lusaka",
          area: "Roma",
          detail: "Roma",
          latitude: -15.4,
          longitude: 28.3,
        },
        fallbackLocalDeliveryCity,
      ),
    ).toBe(true);
    expect(
      isWithinLocalDeliveryCity(
        {
          city: "Lusaka",
          area: "Roma",
          detail: "Roma",
          latitude: -15.4,
          longitude: 35,
        },
        fallbackLocalDeliveryCity,
      ),
    ).toBe(false);
    expect(
      isWithinLocalDeliveryCity(
        {
          city: "Kitwe",
          area: "Town Centre",
          detail: "Town Centre",
          latitude: -12.8,
          longitude: 28.2,
        },
        fallbackLocalDeliveryCity,
      ),
    ).toBe(false);
  });

  it("requires explicit locality or verified coordinates before using saved places offline", () => {
    expect(
      savedPlaceAddressForLocalDelivery(
        { id: "home", label: "Home", detail: "Plot 12, Roma" },
        fallbackLocalDeliveryCity,
      ),
    ).toBeUndefined();
    expect(
      savedPlaceAddressForLocalDelivery(
        {
          id: "lusaka-home",
          label: "Home",
          detail: "Plot 12, Roma, Lusaka",
        },
        fallbackLocalDeliveryCity,
      ),
    ).toMatchObject({ city: "Lusaka", detail: "Home · Plot 12, Roma, Lusaka" });
    expect(
      savedPlaceAddressForLocalDelivery(
        {
          id: "kitwe-home",
          label: "Home",
          detail: "Kitwe, Zambia",
          city: "Kitwe",
          latitude: -12.8,
          longitude: 28.2,
        },
        fallbackLocalDeliveryCity,
      ),
    ).toBeUndefined();
  });

  it("rejects overseas map picks for Intercity and Import receiving addresses", () => {
    const overseas = {
      city: "Harare",
      area: "CBD",
      detail: "Harare CBD",
      country: "Zimbabwe",
      countryCode: "ZW",
    };
    expect(routeAddressRestrictionMessage("intercity", "from", overseas)).toBe(
      "Choose an address within Zambia.",
    );
    expect(routeAddressRestrictionMessage("import", "to", overseas)).toBe(
      "Choose a receiving address within Zambia.",
    );
    expect(
      routeAddressRestrictionMessage("intercity", "to", {
        ...overseas,
        city: "Kitwe",
        country: "Zambia",
        countryCode: "ZM",
      }),
    ).toBeUndefined();
  });
});
