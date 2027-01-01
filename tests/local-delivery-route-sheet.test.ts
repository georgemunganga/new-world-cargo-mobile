import { describe, expect, it } from "vitest";
import {
  routeSheetHeight,
  settleRouteSheet,
} from "../src/features/booking/local-delivery-route-sheet";
describe("Local delivery route editor", () => {
  it("expands to the safe top and stays above the keyboard", () => {
    expect(routeSheetHeight("full", 844, 44)).toBe(792);
    expect(routeSheetHeight("full", 844, 44, 510)).toBe(458);
    expect(routeSheetHeight("full", 510, 44, 510)).toBe(458);
  });
  it("keeps compact and landscape heights inside the available screen", () => {
    expect(routeSheetHeight("compact", 844, 44)).toBe(473);
    expect(routeSheetHeight("compact", 350, 24)).toBe(318);
    expect(routeSheetHeight("hidden", 844, 44)).toBe(0);
  });
  it("dismisses edits by dragging down and expands on upward swipes", () => {
    expect(settleRouteSheet("full", 70, 0, true)).toBe("hidden");
    expect(settleRouteSheet("compact", -55, 0, false)).toBe("full");
    expect(settleRouteSheet("full", 60, 0, false)).toBe("compact");
    expect(settleRouteSheet("compact", 70, 0, false)).toBe("hidden");
  });
  it("recognises a flick but ignores small movements", () => {
    expect(settleRouteSheet("full", 19, 1.1, true)).toBe("hidden");
    expect(settleRouteSheet("compact", -19, -0.8, false)).toBe("full");
    expect(settleRouteSheet("full", 6, 1.1, true)).toBe("full");
  });
});
