import { MobileApiError } from "@/src/infrastructure/api/errors";
import type { ShipmentStatus } from "@/src/domain/shipment";
import { isTerminalStatus } from "@/src/features/tracking/shipment-status-presentation";

// The portal returns a cursor page. These counts cover that page only.
export function recentShipments(items: readonly { status: ShipmentStatus }[]) {
  let active = 0;
  let delivered = 0;
  for (const { status } of items) {
    if (!isTerminalStatus(status)) active++;
    if (status === "delivered") delivered++;
  }
  return { recent: items.length, active, delivered };
}

// A failed refetch can leave data from a previous grant in the query cache.
export function accessDenied(error: unknown) {
  return (
    error instanceof MobileApiError &&
    (error.code === "FORBIDDEN" || error.options.status === 403)
  );
}
