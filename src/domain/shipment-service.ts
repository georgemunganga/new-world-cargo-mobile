import type { CustomerShipment } from "./shipment";

export const shipmentServiceLabels: Record<
  CustomerShipment["service"],
  string
> = {
  local: "Local Delivery",
  intercity: "City-to-City",
  import: "International Import",
  custom: "Custom Request",
};
