import { expect, it } from "vitest";
import {
  localRouteCamera,
  pickupStartZoom,
  pickupScanRadius,
} from "../src/domain/navigation/local-route-camera";
const a = { latitude: -15.4, longitude: 28.3 },
  b = { latitude: -15.46, longitude: 28.34 };
it("frames a single pickup at street level", () => {
  expect(localRouteCamera([], 400, 400)).toBeUndefined();
  expect(localRouteCamera([a], 400, 400)?.zoom).toBe(15);
  expect(localRouteCamera([a, a], 400, 400)?.zoom).toBe(16);
});
it("fits the road and both pins above the sheet and zooms in when hidden", () => {
  const small = localRouteCamera([a, b], 400, 350)!;
  expect(small.zoom).toBeLessThan(localRouteCamera([a, b], 400, 750)!.zoom);
  expect(small.center.latitude).toBeCloseTo(-15.43, 3);
  expect(
    localRouteCamera([a, b, { ...b, longitude: 28.6 }], 400, 350)!.zoom,
  ).toBeLessThan(small.zoom);
});

it("zooms outward for short and long routes and keeps the scan visible", () => {
  for (const zoom of [9, 12, 14, 16]) {
    expect(pickupStartZoom(zoom)).toBeGreaterThan(zoom);
    expect(pickupStartZoom(zoom)).toBeLessThanOrEqual(17.5);
  }
  expect(pickupScanRadius(-15, 0.1, 360)).toBeCloseTo(
    10 * pickupScanRadius(-15, 0.01, 360),
  );
  expect(pickupScanRadius(-15, 0.01, 360)).toBeGreaterThan(350);
});
