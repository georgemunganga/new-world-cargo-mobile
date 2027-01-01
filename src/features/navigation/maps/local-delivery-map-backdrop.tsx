import { CustomerMap, type MapPinPosition } from "@/src/features/navigation/maps/customer-map";
import type { Address } from "@/src/domain/cargo";

export type PickupPinPosition = MapPinPosition;

export function LocalDeliveryMapBackdrop({
  pickup,
  destination,
  pickupPinPosition = "initial",
  destinationPinPosition = "initial",
  adjustingTarget,
  routeReady = false,
  bottomInset,
}: {
  pickup?: Address;
  destination?: Address;
  pickupPinPosition?: PickupPinPosition;
  destinationPinPosition?: PickupPinPosition;
  adjustingTarget?: "pickup" | "destination" | null;
  routeReady?: boolean;
  bottomInset?: number;
}) {
  return (
    <CustomerMap
      fill
      bottomInset={bottomInset}
      mode={routeReady ? "route-preview" : "location-picker"}
      deliveryService="local"
      pickup={pickup}
      destination={destination}
      pickupPinPosition={pickupPinPosition}
      destinationPinPosition={destinationPinPosition}
      adjustingTarget={adjustingTarget}
      routeReady={routeReady}
    />
  );
}
