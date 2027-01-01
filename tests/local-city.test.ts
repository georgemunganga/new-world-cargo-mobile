import { describe, expect, it } from "vitest";
import { isInLocalCity } from "../src/domain/navigation/local-city";
const city = { city: "Lusaka", latitude: -15.4, longitude: 28.3 };
describe("local city restriction", () => {
  it("accepts neighbourhoods identified as part of the same city district", () => {
    expect(
      isInLocalCity(
        {
          city: "Kabwata",
          cityDistrict: "Lusaka District",
          latitude: -15.43,
          longitude: 28.32,
        },
        city,
      ),
    ).toBe(true);
    expect(
      isInLocalCity(
        { city: "Lusaka District", latitude: -15.4, longitude: 28.3 },
        city,
      ),
    ).toBe(true);
    expect(
      isInLocalCity(
        { city: "City of Lusaka", latitude: -15.4, longitude: 28.3 },
        city,
      ),
    ).toBe(true);
  });
  it("covers Greater Lusaka across district lines in either direction", () => {
    const kapela = {
      city: "Lusaka",
      cityDistrict: "Chibombo",
      latitude: -15.3402401,
      longitude: 28.2500486,
    };
    const tenMiles = {
      city: "10 Miles",
      cityDistrict: "Chibombo",
      latitude: -15.2645397,
      longitude: 28.2629703,
    };
    const chongwe = {
      city: "Chongwe",
      cityDistrict: "Chongwe",
      latitude: -15.332826,
      longitude: 28.678979,
    };
    expect(isInLocalCity(kapela, tenMiles)).toBe(true);
    expect(isInLocalCity(chongwe, kapela)).toBe(true);
    expect(isInLocalCity(tenMiles, chongwe)).toBe(true);
    expect(
      isInLocalCity(
        { city: "Chilanga", latitude: -15.56, longitude: 28.28 },
        city,
      ),
    ).toBe(true);
  });
  it("checks both endpoints against 50 km even if the city labels match", () => {
    const outside = { city: "Lusaka", latitude: -14.9669, longitude: 28.2833 };
    expect(isInLocalCity({ ...outside, latitude: -14.9671 }, city)).toBe(true);
    expect(isInLocalCity(outside, city)).toBe(false);
    expect(isInLocalCity(city, outside)).toBe(false);
    expect(
      isInLocalCity(
        { city: "Chibombo", latitude: -14.6926549, longitude: 28.1074311 },
        city,
      ),
    ).toBe(false);
    expect(
      isInLocalCity({ city: "", latitude: -15.4, longitude: 28.3 }, city),
    ).toBe(false);
  });
  it("allows another address in the detected city", () => {
    expect(
      isInLocalCity(
        { city: " lusaka ", latitude: -15.3, longitude: 28.4 },
        city,
      ),
    ).toBe(true);
  });
  it("rejects another city, missing GPS and coordinates outside Zambia", () => {
    expect(
      isInLocalCity({ city: "Kitwe", latitude: -12.8, longitude: 28.2 }, city),
    ).toBe(false);
    expect(isInLocalCity(city, undefined)).toBe(false);
    expect(isInLocalCity({ city: "Lusaka" }, city)).toBe(false);
    expect(isInLocalCity({ ...city, latitude: 51 }, city)).toBe(false);
  });
});
