import { expect, it } from "vitest";
import {
  matchingOriginOffices,
  pin,
} from "../src/domain/navigation/origin-offices";
const place = { countryCode: "CN", latitude: 23, longitude: 112 };
const near = { ...place, branchId: "2", longitude: 113 };
const far = { ...place, branchId: "1", longitude: 119 };
it("ranks only configured offices within the selected country", () => {
  const unknown = { countryCode: "cn", branchId: "3" };
  expect(
    matchingOriginOffices(
      [
        far,
        unknown,
        { ...place, branchId: "4", countryCode: "VN" },
        place,
        near,
      ],
      place,
    ),
  ).toEqual([near, far, unknown]);
});
it("does not silently substitute countries or accept Zambia", () => {
  for (const countryCode of ["ZM", "ZMB", "", undefined]) {
    expect(
      matchingOriginOffices([{ ...near, countryCode }], {
        ...place,
        countryCode,
      }),
    ).toEqual([]);
  }
  expect(matchingOriginOffices([near], { countryCode: "JP" })).toEqual([]);
});
it("matches exact country names when a code is unavailable", () => {
  const china = { country: "China", branchId: "1" };
  expect(matchingOriginOffices([china], { country: " china " })).toEqual([
    china,
  ]);
  expect(matchingOriginOffices([china], { country: "Chi" })).toEqual([]);
});
it("rejects invalid pins", () => {
  expect(pin({ ...place, longitude: 181 })).toBeUndefined();
  expect(pin({ latitude: 0, longitude: 0 })).toBeUndefined();
});
