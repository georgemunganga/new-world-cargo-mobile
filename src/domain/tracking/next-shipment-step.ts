import type { Shipment } from "../cargo";

export function nextShipmentStep({
  service,
  status,
  id,
}: Pick<Shipment, "service" | "status" | "id">) {
  if (service === "local") return;
  if(service==="custom" && status==="pending") return "We will review your request and confirm the next steps.";
  const overseas = service === "import";
  switch (status) {
    case "pending":
      if (id.startsWith("booking-"))
        return overseas
          ? "Wait for warehouse instructions before sending cargo. Keep the booking reference for your supplier."
          : "Wait for the pickup or drop-off instructions before handing over your parcel.";
      return overseas
        ? "Check the receiving warehouse and parcel reference with your supplier."
        : "Check pickup arrangements before handing over the parcel.";
    case "pickup_scheduled":
      return "Have your parcel and reference ready for collection.";
    case "picked_up":
      return overseas
        ? "Watch for the warehouse receipt and measured weight."
        : "Watch for the departure update from the origin branch.";
    case "in_transit":
      return overseas
        ? "Check shipment updates for arrival and customs clearance."
        : "Wait for arrival at the destination branch before travelling to collect.";
    case "at_destination":
      return "Wait for a collection notice or delivery assignment. Keep your reference handy.";
    case "out_for_delivery":
      return "Keep your phone nearby. Confirm receipt only after you receive your parcel.";
    case "delayed":
      return "Check the latest event for a revised arrival time or contact support.";
    case "failed":
      return "Contact support with your reference to arrange the next handover.";
  }
}
