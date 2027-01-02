import type { CustomerShipment } from "@/src/domain/shipment";

export type PortalShipment = {
  id: number | string;
  routePoints?: Record<"pickup"|"destination",{latitude:number;longitude:number}>;
  trackingNumber?: string;
  confirmationCode?: string | null;
  code?: string;
  reference?: string;
  packageName?: string;
  parcelOwner?: string;
  title?: string;
  transportMode?: "air" | "sea" | string;
  service?: CustomerShipment["service"];
  status?: CustomerShipment["status"];
  statusLabel?: string;
  cancellationFeeMinor?: number | null;
  deliveryDetails?: CustomerShipment["deliveryDetails"];
  allowedActions?: string[];
  origin?: CustomerShipment["origin"] | string | null;
  destination?: CustomerShipment["destination"] | string | null;
  etaLabel?: string;
  eta_label?: string;
  date_label?: string;
  branch_id?: number | string | null;
  progress?: number | string | null;
  events?: {
    id?: string | number;
    label?: string;
    detail?: string;
    occurredAt?: string | null;
    displayTime?: string;
    complete?: boolean;
    current?: boolean;
  }[];
  updatedAt?: string | null;
  revision?: number | string;
};

function addressFrom(value: PortalShipment["origin"], fallback: string): CustomerShipment["origin"] {
  if (value && typeof value === "object") return value;
  return { city: value || fallback };
}

export function mapPortalShipment(item: PortalShipment): CustomerShipment {
  const mode = item.transportMode === "sea" || item.transportMode === "air" ? item.transportMode : undefined;
  const service = item.service ?? (mode ? "import" : "local");
  const code = item.trackingNumber || item.code || item.reference || String(item.id);
  const title = item.parcelOwner || item.packageName || item.title || "Shipment";
  const progressPercent = Math.max(0, Math.min(100, Number(item.progress ?? 0) || 0));
  const status = normalizeStatus(item.status);
  const events = (item.events ?? []).map((event, index) => ({
    id: String(event.id ?? `${item.id}-event-${index}`),
    label: event.label || "Tracking update",
    detail: event.detail || `Shipment ${code}`,
    ...(event.occurredAt ? { occurredAt: event.occurredAt } : {}),
    displayTime: event.displayTime || (event.current ? "Current stage" : "Pending"),
    state: event.current ? "current" as const : event.complete ? "complete" as const : "upcoming" as const,
  }));
  return {
    id: String(item.id),
    code,
    ...(status === "cancelled" && item.cancellationFeeMinor === 0 ? { cancellationFeeMinor: 0 } : {}),
    ...(item.service === "local" && item.deliveryDetails ? { deliveryDetails: deliveryDetails(item.deliveryDetails) } : {}),
    ...(item.confirmationCode ? { confirmationCode: item.confirmationCode } : {}),
    title,
    service,
    status,
    ...(item.statusLabel ? { statusLabel: item.statusLabel } : {}),
    ...(item.allowedActions?.length ? { allowedActions: item.allowedActions as CustomerShipment["allowedActions"] } : {}),
    origin: {...addressFrom(item.origin, "Origin"),...item.routePoints?.pickup},
    destination: {...addressFrom(item.destination, "Destination"),...item.routePoints?.destination},
    etaLabel: item.etaLabel ?? item.eta_label,
    dateLabel: item.date_label,
    trackingProgress: {
      distanceLabel: status === "delivered" ? "Delivery complete" : `${progressPercent}% of recorded journey`,
      pickupTime: events.find((event) => event.state === "complete")?.displayTime ?? "Awaiting pickup",
      arrivalTime: item.etaLabel ?? item.eta_label ?? "To be confirmed",
      fraction: progressPercent / 100,
      mapLabel: `${addressFrom(item.origin, "Origin").city} to ${addressFrom(item.destination, "Destination").city}`,
      stages: events.map((event) => event.label),
    },
    trackingEvents: events,
    ...(item.updatedAt ? { updatedAt: item.updatedAt } : {}),
    revision: Number(item.revision ?? 1) || 1,
    ...(item.branch_id ? { branchId: String(item.branch_id) } : {}),
  };
}

const portalStatuses: CustomerShipment["status"][] = [
  "pending",
  "pickup_scheduled",
  "picked_up",
  "in_transit",
  "at_destination",
  "out_for_delivery",
  "delivered",
  "delayed",
  "failed",
  "cancelled",
];

/**
 * Passes the portal status through untouched. Collapsing unknown values to
 * "pending" is deliberate only as a last resort: a cancelled or failed
 * shipment must never be reported as still pending.
 */
function normalizeStatus(status?: string): CustomerShipment["status"] {
  const candidate = (status ?? "").trim() as CustomerShipment["status"];
  return portalStatuses.includes(candidate) ? candidate : "pending";
}

function deliveryDetails(raw: NonNullable<CustomerShipment["deliveryDetails"]>) {
  const text = (value: unknown) => typeof value === "string" ? value.trim() || undefined : undefined;
  const contact = (person: typeof raw.sender) => ({ name: text(person?.name), phone: text(person?.phone) });
  return {
    sender: contact(raw.sender), recipient: contact(raw.recipient),
    vehicle: text(raw.vehicle), schedule: text(raw.schedule), scheduledAt: text(raw.scheduledAt),
    quoteMinor: Number.isSafeInteger(raw.quoteMinor) ? raw.quoteMinor : undefined,
    currency: text(raw.currency),
  };
}
