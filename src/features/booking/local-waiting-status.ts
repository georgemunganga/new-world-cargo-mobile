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
