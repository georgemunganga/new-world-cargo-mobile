import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const readSource = (relativePath: string) =>
  readFileSync(join(process.cwd(), relativePath), "utf8");

describe("booking map-backed drawer preservation contract", () => {
  it("keeps the shared map and draggable sheet in route and follow-up form shells", () => {
    const routeShell = readSource(
      "features/booking/components/booking-map-route-shell.tsx",
    );
    const formShell = readSource("features/booking/components/booking-ui.tsx");
    const frame = readSource(
      "features/booking/components/booking-map-drawer-frame.tsx",
    );

    expect(routeShell).toContain("<BookingMapDrawerFrame");
    expect(formShell).toContain("<BookingMapDrawerFrame");
    expect(frame).toContain("<CustomerMap");
    expect(frame).toContain("useBookingDrawerSnap");
    expect(frame).toContain("...panHandlers");
    expect(frame).toContain("toggleExpanded");
  });

  it("keeps all four service route screens on their established map experience", () => {
    const localRoute = readSource(
      "features/booking/screens/local-delivery/route-screen.tsx",
    );
    expect(localRoute).toContain("<LocalDeliveryMapBackdrop");
    expect(localRoute).toContain("getLocalDeliveryRouteSheetState");
    expect(localRoute).toContain("useBookingDrawerSnap");

    for (const path of [
      "features/booking/screens/import/route-screen.tsx",
      "features/booking/screens/intercity/route-screen.tsx",
      "features/booking/screens/custom/route-screen.tsx",
    ]) {
      expect(readSource(path)).toContain("<BookingMapRouteShell");
    }
  });

  it("keeps an intermediate resting snap and expanded editing snap", () => {
    const snapHook = readSource("lib/use-cases/use-booking-drawer-snap.ts");
    expect(snapHook).toContain('"half"');
    expect(snapHook).toContain('"expanded"');
    expect(snapHook).toContain("setExpanded(true)");
    expect(snapHook).toContain("setExpanded(false)");

    const localHeights = readSource("lib/local-delivery-route-sheet.ts");
    expect(localHeights).toContain('"compact"');
    expect(localHeights).toContain('"adjusting-pin"');
    expect(localHeights).toContain('"editing"');
  });
});
