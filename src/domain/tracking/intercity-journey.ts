import type { Shipment } from "../cargo";
import type { DeliveryStage } from "./delivery-stages";
import { nextShipmentStep } from "./next-shipment-step";

export function intercityJourney(
  order: Shipment,
  phase?: DeliveryStage["stage"],
) {
  const step = (index: number | null, title: string, detail: string) => ({
    index,
    title,
    detail,
  });
  const status = order.status;
  if (status === "delivered")
    return step(4, "Delivered", "Your parcel has been delivered.");
  if (status === "cancelled" || status === "failed")
    return step(
      null,
      order.statusLabel ||
        (status === "failed" ? "Delivery failed" : "Cancelled"),
      "Open the order for details.",
    );
  if (status === "delayed")
    return step(
      null,
      "Delivery delayed",
      "Check tracking history for the latest update.",
    );
  switch (phase) {
    case "assigned":
      return step(
        1,
        "Pickup team assigned",
        "Have your parcel ready for collection.",
      );
    case "collected":
      return step(
        2,
        "Parcel collected",
        "Your parcel is with the pickup team.",
      );
    case "handover":
      return step(
        2,
        "Handing over to driver",
        "Your parcel is being transferred for the journey.",
      );
    case "in_transit":
      return step(
        3,
        "On the way",
        "Your parcel is travelling to its destination.",
      );
    case "awaiting_customer":
      return step(
        3,
        "Ready for handover",
        "Confirm receipt on Home only after receiving your parcel.",
      );
    case "searching":
    case "matching":
      return step(
        0,
        "Finding a courier",
        "Checking availability near the pickup.",
      );
    case "timed_out":
      return step(
        0,
        "Search timed out",
        "Your order is still open. Check again or contact support.",
      );
  }
  const next = nextShipmentStep(order) ?? "Updates appear here automatically.";
  switch (status) {
    case "pickup_scheduled":
      return step(0, "Pickup scheduled", next);
    case "picked_up":
      return step(2, "Parcel collected", next);
    case "in_transit":
      return step(3, "On the way", next);
    case "out_for_delivery":
      return step(3, "Out for delivery", next);
    case "at_destination":
      return order.statusLabel === "Received"
        ? step(
            2,
            "Parcel received",
            "Check tracking history for the latest checkpoint.",
          )
        : step(3, "At destination", next);
    default:
      return step(
        0,
        order.statusLabel === "Awaiting review"
          ? "Order received"
          : order.statusLabel || "Order received",
        order.id.startsWith("booking-")
          ? "Waiting for pickup or drop-off instructions."
          : "Pickup updates will appear here.",
      );
  }
}
