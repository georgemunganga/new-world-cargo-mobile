import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const readHomeFile = (relativePath: string) =>
  readFileSync(join(process.cwd(), relativePath), "utf8");

const homeScreen = readHomeFile("features/home/screens/tabs/index-screen.tsx");

describe("Home screen presentation contract", () => {
  it("announces the unread notification state on the notification control", () => {
    const header = readHomeFile(
      "features/home/components/customer-home-header.tsx",
    );
    expect(header).toContain("Open notifications, unread notifications");
    expect(header).toContain("You have unread notifications.");
  });

  it("keeps a compact active shipment map, route, status, and tracking access", () => {
    const snapshot = readHomeFile(
      "features/home/components/delivery-snapshot.tsx",
    );
    expect(snapshot).toContain("NativeMapSurface");
    expect(snapshot).toContain("height={148}");
    expect(snapshot).toContain("shipment.statusLabel || status.label");
    expect(snapshot).toContain(
      "shipment.pickup.city} → {shipment.destination.city",
    );
    expect(snapshot).toContain("Open tracking");
    expect(homeScreen).toContain("shipmentDestination(activeShipment)");
  });

  it("preserves all four service destinations and global tracking entry", () => {
    for (const destination of [
      "/import/route",
      "/intercity/route",
      "/local-delivery/route",
      "/custom/route",
      "/tracking",
      "/notifications",
      "/account",
      "/shipments",
    ]) {
      expect(homeScreen).toContain(`router.push("${destination}" as Href)`);
    }
    expect(homeScreen).toContain('title="Local Delivery"');
    expect(homeScreen).toContain('variant="wide"');
    expect(homeScreen).toContain('title="Custom Request"');
    expect(homeScreen).toContain('variant="custom"');
  });

  it("allows long service and shipment labels to wrap instead of clipping", () => {
    const serviceTile = readHomeFile(
      "features/home/components/home-service-tile.tsx",
    );
    const orderRow = readHomeFile("features/home/components/my-order-row.tsx");
    expect(serviceTile).toContain('flexWrap: "wrap"');
    expect(serviceTile).not.toContain("numberOfLines");
    expect(orderRow).toContain('flexWrap: "wrap"');
    expect(orderRow).not.toContain("numberOfLines");
  });
});
