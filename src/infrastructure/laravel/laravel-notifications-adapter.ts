import { apiClient } from "@/src/infrastructure/api/client";
import type {
  CustomerNotification,
  CustomerNotificationTone,
} from "@/src/domain/notifications";
import type { NotificationsRepository } from "@/src/infrastructure/repositories/types";

import { MobileApiError } from "@/src/infrastructure/api/errors";

type LaravelNotificationType =
  "progress" | "arrival" | "payment" | "exception" | "general";

type LaravelNotification = {
  id?: string | number;
  type?: LaravelNotificationType | string;
  customerId?: string | number;
  revision?: number;
  occurredAt?: string | null;
  title?: string;
  body?: string;
  displayTime?: string;
  shipmentId?: string | number | null;
  unread?: boolean;
};

function toneFor(type: string): CustomerNotificationTone {
  if (type === "payment") return "warning";
  if (type === "arrival") return "success";
  if (type === "exception") return "error";
  return "info";
}

function iconFor(type: string) {
  if (type === "payment") return "receipt-text-outline";
  if (type === "arrival") return "truck-check-outline";
  if (type === "exception") return "alert-circle-outline";
  return "bell-outline";
}

function routeFor(raw: LaravelNotification) {
  if (validId(raw.shipmentId)) return `/shipments/${raw.shipmentId}`;
  if (raw.type === "payment") return "/bills";
  return undefined;
}

function validId(id: unknown) {
  return typeof id === "number"
    ? Number.isSafeInteger(id) && id > 0
    : typeof id === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

function mapNotification(raw: LaravelNotification): CustomerNotification {
  if (
    !validId(raw?.id) ||
    typeof raw.unread !== "boolean" ||
    (raw.revision !== undefined &&
      (!Number.isSafeInteger(raw.revision) || raw.revision < 1)) ||
    (raw.occurredAt != null &&
      (typeof raw.occurredAt !== "string" ||
        !Number.isFinite(Date.parse(raw.occurredAt)))) ||
    [raw.title, raw.body, raw.displayTime].some(
      (v) => v != null && typeof v !== "string",
    )
  )
    throw Error("Invalid notification");
  const type = raw.type || "general";
  const normalizedType: CustomerNotification["type"] = [
    "progress",
    "arrival",
    "payment",
    "exception",
  ].includes(type)
    ? (type as CustomerNotification["type"])
    : "general";
  return {
    id: String(raw.id),
    title: raw.title || "Newworld Cargo update",
    detail: raw.body || "Open this update for more details.",
    type: normalizedType,
    tone: toneFor(normalizedType),
    icon: iconFor(normalizedType),
    route: routeFor(raw),
    displayTime: raw.displayTime,
    occurredAt: raw.occurredAt ?? undefined,
    revision: raw.revision,
    unread: raw.unread,
  };
}

const endpoint = "/api/v1/notifications";

async function listNotifications() {
  const { data } = await apiClient.get<{ data: LaravelNotification[] }>(
    endpoint,
  );
  if (!Array.isArray(data) || data.length > 100)
    throw Error("Invalid inbox snapshot");
  const items = new Map<string, CustomerNotification>();
  for (const raw of data) {
    const item = mapNotification(raw);
    if (String(raw.customerId) !== String(data[0].customerId))
      throw Error("Inconsistent inbox owner");
    const old = items.get(item.id);
    const delta = (item.revision ?? 1) - (old?.revision ?? 1);
    // Read does not necessarily bump the notification revision.
    if (!old || delta > 0 || (delta === 0 && !item.unread))
      items.set(item.id, item);
  }
  return [...items.values()];
}

export const laravelNotificationsRepository: NotificationsRepository = {
  listNotifications,
  async markRead(id) {
    if (!validId(id)) throw Error("Invalid notification reference");
    try {
      const response = await apiClient.patch<{ data: LaravelNotification }>(
        endpoint + "/" + id + "/read",
      );
      const result = mapNotification(response.data);
      if (result.id !== id || result.unread)
        throw Error("Notification read was not confirmed");
      return result;
    } catch (error) {
      if (!(
        error instanceof MobileApiError &&
        ["TIMEOUT", "NETWORK_UNAVAILABLE"].includes(error.code)
      ))
        throw error;
      const confirmed = (await listNotifications()).find(
        (item) => item.id === id && !item.unread,
      );
      if (!confirmed) throw error;
      return confirmed;
    }
  },
  async markAllRead() {
    // A retry could mark a newly arrived message read. Require a confirmed response.
    await apiClient.post(endpoint + "/read-all");
  },
};
