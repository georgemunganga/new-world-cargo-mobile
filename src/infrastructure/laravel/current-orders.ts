import { apiClient } from "../api/client";
import {
  mapPortalShipment,
  type PortalShipment,
} from "./portal-shipment-contract";
import { isTerminalStatus } from "@/src/domain/shipment";

type Row = Omit<PortalShipment, "status"> & {
  status?: string;
  bookingId?: string;
  shipmentId?: string | null;
};
type Page = { data: Row[]; meta?: { nextCursor?: string | null } };

export async function readOrderPages(path: string, signal?: AbortSignal) {
  const rows: Row[] = [];
  const seen = new Set<string>();
  let cursor = "";
  do {
    const url =
      path +
      "?per_page=50" +
      (cursor ? "&cursor=" + encodeURIComponent(cursor) : "");
    const page: Page = await apiClient.get<Page>(url, { signal });
    if (!Array.isArray(page?.data)) throw Error("Invalid orders page");
    rows.push(...page.data);
    cursor = page.meta?.nextCursor ?? "";
    if (typeof cursor !== "string" || seen.has(cursor))
      throw Error("Invalid orders cursor");
    seen.add(cursor);
  } while (cursor);
  return rows;
}

export function openOrders(requests: Row[], shipments: Row[]) {
  const result = new Map<string, ReturnType<typeof mapPortalShipment>>();
  for (const row of requests) {
    if (
      row.shipmentId != null ||
      !["pending", "booking_confirmed"].includes(row.status ?? "")
    )
      continue;
    const id = "booking-" + row.bookingId;
    if (!/^[1-9][0-9]*$/.test(row.bookingId ?? "") || row.id !== id)
      throw Error("Invalid booking");
    if (!result.has(id))
      result.set(
        id,
        mapPortalShipment({
          ...row,
          id,
          status: "pending",
          statusLabel:
            row.status === "booking_confirmed"
              ? "Booking accepted"
              : "Requested",
        }),
      );
  }
  for (const row of shipments) {
    const id = String(row.id);
    if (!/^[1-9][0-9]*$/.test(id)) throw Error("Invalid shipment");
    if (
      ["closed", "rejected", "returned", "completed", "canceled"].includes(
        row.status ?? "",
      )
    )
      continue;
    const shipment = mapPortalShipment(row as PortalShipment);
    if (!isTerminalStatus(shipment.status) && !result.has(id))
      result.set(id, shipment);
  }
  const date = (value?: string) => Date.parse(value ?? "") || 0;
  return Array.from(result.values()).sort(
    (a, b) => date(b.updatedAt) - date(a.updatedAt),
  );
}
export async function fetchOpenOrders(signal?: AbortSignal) {
  const [bookings, shipments] = await Promise.all(
    ["bookings", "shipments"].map((path) =>
      readOrderPages("/api/v1/" + path, signal),
    ),
  );
  return openOrders(bookings, shipments);
}
