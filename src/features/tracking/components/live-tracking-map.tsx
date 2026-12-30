import { CustomerMap } from "@/src/features/navigation/maps/customer-map";
import { trackingRouteOverview } from "@/src/domain/navigation/tracking-route";
import type { Shipment } from "@/src/domain/cargo";

export function LiveTrackingMap({
  shipment,
  position,
}: {
  shipment: Shipment;
  position?: { latitude: number; longitude: number };
}) {
  const route = trackingRouteOverview(shipment);
  return (
    <CustomerMap
      operatorPosition={position}
      pickup={route.pickup}
      destination={route.destination}
      mode={shipment.service === "import" ? "international" : "route-preview"}
      deliveryService={shipment.service}
      shipment={shipment}
      routeProgress={shipment.trackingProgress?.fraction ?? 0}
    />
  );
}
