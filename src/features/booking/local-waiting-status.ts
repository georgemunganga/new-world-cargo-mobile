import type { CustomerShipment, ShipmentStatus } from "@/src/domain/shipment";

const labels: Record<ShipmentStatus, string> = {
  pending: "Delivery requested",
  pickup_scheduled: "Pickup scheduled",
  picked_up: "Parcel collected",
  in_transit: "On the way",
  at_destination: "At destination",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  delayed: "Delivery delayed",
  failed: "Delivery failed",
  cancelled: "Delivery cancelled",
};

export function waitingStatus(
  shipment?: Pick<CustomerShipment, "status" | "statusLabel"> | null,
) {
  const status = shipment?.status ?? "pending";
  const terminal = ["failed", "cancelled", "delivered"].includes(status);
  const label = shipment?.statusLabel?.trim();
  return {
    title:
      status === "pending" && label && !/^pending$/i.test(label)
        ? label
        : labels[status],
    terminal,
  };
}

// The pickup animation is visual feedback only. Dispatch text and deadlines
// still come exclusively from the customer dashboard.
export function showPickupScan(
  shipment: Pick<CustomerShipment, "status" | "statusLabel"> | null | undefined,
  searching: boolean | undefined,
  scheduled: boolean,
) {
  if (shipment && waitingStatus(shipment).terminal) return false;
  if (searching !== undefined) return searching;
  if (scheduled || shipment?.status !== "pending") return false;
  return /^(pending|requested|delivery requested|awaiting review|booking requested|booking accepted)?$/i.test(
    shipment.statusLabel?.trim() ?? "",
  );
}

// Opening the options sheet is read-only. Direct cancellation always needs
// explicit authority from the current server response.
export function cancellationOption(
  shipment: Pick<
    CustomerShipment,
    "service" | "status" | "revision" | "allowedActions"
  > | null,
  offline: boolean,
  progress: number | null,
) {
  if (
    shipment?.service !== "local" ||
    shipment.status !== "pending" ||
    progress !== 0
  )
    return null;
  if (offline) return "offline";
  return shipment.revision && shipment.allowedActions?.includes("cancel")
    ? "cancel"
    : "support";
}
