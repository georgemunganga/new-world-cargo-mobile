import {
  supportOrders,
  type OrderRow,
} from "@/src/infrastructure/laravel/current-orders";
import { toUiShipment } from "./shipment-ui-mapper";
import { isActiveShipment, shipmentDestination } from "./shipment-navigation";

const labels = {
  local: "Local Delivery",
  intercity: "City-to-City",
  import: "International Import",
  custom: "Custom Request",
} as const;

export function shipmentHistory(bookings: OrderRow[], shipments: OrderRow[]) {
  const live = new Map(shipments.map((row) => [String(row.id), row]));
  const byCode = new Map(
    shipments
      .filter((row) => row.trackingNumber)
      .map((row) => [row.trackingNumber, String(row.id)]),
  );
  const originals = new Map<string, OrderRow>();
  const unlinked: OrderRow[] = [];
  for (const row of bookings) {
    if (
      row.status === "draft" ||
      !/^[1-9]\d*$/.test(row.bookingId ?? "") ||
      row.id !== "booking-" + row.bookingId
    )
      continue;
    const id =
      row.shipmentId ?? byCode.get(row.trackingNumber ?? row.reference);
    if (id && live.has(id)) {
      originals.set(id, row);
    } else {
      // Keep the order visible if the shipment page is still loading or failed.
      originals.set(String(row.id), row);
      unlinked.push({ ...row, shipmentId: null });
    }
  }
  return supportOrders(unlinked, shipments).map((order) => {
    const original = originals.get(order.id);
    const service = original?.service ?? order.service;
    const label = labels[service] ?? "Shipment";
    const booking = order.id.startsWith("booking-");
    const item = toUiShipment(order);
    const title =
      original?.packageName || live.get(order.id)?.packageName || item.title;
    const shipment = {
      ...item,
      title: title === "Online booking request" ? label : title,
    };
    const path =
      booking && service !== "local"
        ? "/shipments/" + order.id
        : shipmentDestination(shipment);
    const search = [
      label,
      service,
      order.code,
      original?.reference,
      original?.trackingNumber,
      order.title,
      title,
      shipment.pickup.area,
      shipment.pickup.city,
      shipment.destination.area,
      shipment.destination.city,
      shipment.statusLabel,
    ]
      .join(" ")
      .toLowerCase()
      .replace(/-/g, " ");
    return { shipment, category: { service, label }, path, search };
  });
}

export function filterHistory(
  rows: ReturnType<typeof shipmentHistory>,
  filter: "all" | "active" | "delivered",
  query: string,
) {
  const needle = query.trim().toLowerCase().replace(/-/g, " ");
  return rows.filter(
    ({ shipment, search }) =>
      search.includes(needle) &&
      (filter === "all" ||
        (filter === "active"
          ? isActiveShipment(shipment)
          : shipment.status === "delivered")),
  );
}
