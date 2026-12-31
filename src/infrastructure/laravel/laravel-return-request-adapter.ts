import { apiClient } from "@/src/infrastructure/api/client";
import type { ReturnHandover, ReturnReason, ReturnRequest, ReturnRequestStatus } from "@/src/domain/return-request";
import type { ReturnRequestRepository } from "@/src/infrastructure/repositories/types";

type LaravelReturnRequestResponse = {
  id?: string | number;
  revision?: number;
  shipmentId?: string;
  shipment_id?: string | number;
  shipmentReference?: string;
  shipment_reference?: string;
  trackingNumber?: string | null;
  reason?: ReturnReason;
  handover?: ReturnHandover | "pickup" | "drop_off";
  status?: ReturnRequestStatus | "requested" | "cancelled" | "in_transit";
  displayStatus?: string;
  createdLabel?: string;
  created_label?: string;
  created_at?: string;
};

function mapHandover(value?: LaravelReturnRequestResponse["handover"]): ReturnHandover {
  return value === "pickup" || value === "courier-pickup" ? "courier-pickup" : "collection-point";
}

const returnStatuses: ReturnRequestStatus[] = ["draft", "requested", "approved", "in_transit", "completed", "rejected", "cancelled"];

/** Passes the portal status through; collapsing hid rejected and completed returns. */
function mapStatus(value?: LaravelReturnRequestResponse["status"]): ReturnRequestStatus {
  const candidate = (value ?? "") as ReturnRequestStatus;
  return returnStatuses.includes(candidate) ? candidate : "requested";
}

export function mapReturnRequest(raw: LaravelReturnRequestResponse): ReturnRequest {
  return {
    id: String(raw.id ?? raw.shipment_id ?? raw.shipmentId ?? ""),
    revision: raw.revision,
    shipmentId: String(raw.shipmentId ?? raw.shipment_id ?? ""),
    shipmentReference: raw.shipmentReference ?? raw.shipment_reference ?? raw.trackingNumber ?? "Shipment",
    reason: raw.reason ?? "other",
    handover: mapHandover(raw.handover),
    status: mapStatus(raw.status),
    createdLabel: raw.createdLabel ?? raw.created_label ?? raw.created_at ?? "Recently",
  };
}

export const laravelReturnRequestRepository: ReturnRequestRepository = {
  async listRequests() {
    const response = await apiClient.get<{ data: LaravelReturnRequestResponse[] }>("/api/v1/returns");
    return response.data.map(mapReturnRequest);
  },
  async submitReturn(input) {
    if (input.shipment.status !== "delivered" || !/^[1-9]\d*$/.test(input.shipment.id) ||
        !Number.isSafeInteger(Number(input.shipment.id)) ||
        !["courier-pickup", "collection-point"].includes(input.handover) ||
        !["damaged", "incorrect", "changed-mind", "other"].includes(input.reason))
      throw Error("Select an eligible delivered shipment and return details.");
    const response = await apiClient.post<{ data: LaravelReturnRequestResponse }>("/api/v1/returns", {
      shipmentId: Number(input.shipment.id),
      reason: input.reason,
      handover: input.handover === "courier-pickup" ? "pickup" : "drop_off",
    });
    const raw = response.data;
    if (!raw?.id || !/^[1-9]\d*$/.test(String(raw.id)) ||
        !Number.isSafeInteger(Number(raw.id)) || String(raw.shipmentId) !== input.shipment.id ||
        raw.reason !== input.reason ||
        !["pickup", "drop_off", "courier-pickup", "collection-point"].includes(raw.handover ?? "") ||
        mapHandover(raw.handover) !== input.handover ||
        !["requested", "approved", "in_transit"].includes(raw.status ?? ""))
      throw Error("Refresh your returns before continuing.");
    return mapReturnRequest(raw);
  },
};
