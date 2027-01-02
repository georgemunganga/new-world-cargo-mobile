import { cancelOnce } from "./cancellation-recovery";
import { apiClient } from "@/src/infrastructure/api/client";
import type { ShipmentRepository } from "@/src/infrastructure/repositories/types";
import { mapPortalShipment } from "./portal-shipment-contract";
import type { PortalShipment } from "./portal-shipment-contract";

export const laravelShipmentRepository: ShipmentRepository = {
  async listShipments() {
    const response = await apiClient.get<{ data: PortalShipment[] }>(
      "/api/v1/shipments",
    );
    return response.data.map(mapPortalShipment);
  },
  async performAction(id, action, expectedRevision) {
    const booking =
      action === "cancel" &&
      expectedRevision === 1 &&
      /^booking-([1-9]\d*)$/.exec(id);
    if (!booking && !/^[1-9]\d*$/.test(id))
      throw Error("Select a confirmed shipment.");
    const path = booking
      ? "/api/v1/bookings/" + booking[1]
      : "/api/v1/shipments/" + id;
    const { data } = await apiClient.get<{ data: PortalShipment }>(path);
    const revision = Number(data?.revision);
    if (
      (booking &&
        (data?.service !== "local" ||
          Boolean(
            (data as PortalShipment & { shipmentId?: string }).shipmentId,
          ))) ||
      String(data?.id) !== id ||
      !Number.isSafeInteger(revision) ||
      revision < 1 ||
      (expectedRevision !== undefined && expectedRevision !== revision) ||
      !Array.isArray(data.allowedActions) ||
      !data.allowedActions.includes(action) ||
      (action === "cancel" && data.status !== "pending")
    )
      throw Error("Shipment changed. Refresh before continuing.");
    const submit = () =>
      apiClient.post<{ data: PortalShipment }>(
        booking
          ? path + "/cancel"
          : `/api/v1/shipments/${encodeURIComponent(id)}/actions`,
        { action },
        { headers: { "If-Match": String(revision) } },
      );
    const response =
      action === "cancel"
        ? await cancelOnce(path, submit, () =>
            apiClient.get<{ data: PortalShipment }>(path),
          )
        : await submit();
    if (
      String(response.data?.id) !== id ||
      (action === "cancel" &&
        (response.data.status !== "cancelled" ||
          Number(response.data.revision) !== revision + 1))
    )
      throw Error("Cancellation or action unconfirmed. Refresh your shipment.");
    return mapPortalShipment(response.data);
  },
  async getShipment(id) {
    const booking = /^booking-([1-9][0-9]*)$/.exec(id);
    if (booking) {
      const { data } = await apiClient.get<{
        data: PortalShipment & { shipmentId?: string | null };
      }>("/api/v1/bookings/" + booking[1]);
      if (!data.shipmentId) return mapPortalShipment(data);
      id = String(data.shipmentId);
    }
    const response = await apiClient.get<{ data: PortalShipment }>(
      `/api/v1/shipments/${encodeURIComponent(id)}`,
    );
    return mapPortalShipment(response.data);
  },
};

export async function sendCancellationFeedback(
  id: string,
  reasons: string[],
  comment: string,
) {
  const booking = /^booking-([1-9]\d*)$/.exec(id);
  if (!booking) throw Error("Invalid booking");
  const response = await apiClient.post<{ data: { received: boolean } }>(
    "/api/v1/bookings/" + booking[1] + "/cancellation-feedback",
    { reasons, comment: comment.trim() },
  );
  if (response.data?.received !== true) throw Error("Feedback not confirmed");
}
