import type { Shipment } from "@/src/domain/cargo";
import { normaliseTrackingCode } from "@/src/domain/tracking";

export { normaliseTrackingCode };

export function findShipmentForTrackingCode(value: string, shipments: Shipment[]) {
  const code = normaliseTrackingCode(value);
  return shipments.find((shipment) => normaliseTrackingCode(shipment.reference) === code || normaliseTrackingCode(shipment.id) === code);
}
