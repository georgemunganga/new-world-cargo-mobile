import { MobileApiError } from "@/src/infrastructure/api/errors";
import { cancelOnce } from "./cancellation-recovery";
import { apiClient } from "@/src/infrastructure/api/client";
import { mapReturnRequest } from "./laravel-return-request-adapter";
import { mapSupportCase } from "./laravel-support-adapter";
import type { PortalShipment } from "./portal-shipment-contract";

const topics = {
  missed_pickup: "Missed pickup",
  failed_delivery: "Failed delivery",
  missing: "Missing parcel",
  damaged: "Damaged parcel",
  disputed_delivery: "Delivery disputed",
  cancellation_help: "Cancellation assistance",
};
type Report = {
  shipmentId: string;
  issue: keyof typeof topics;
  detail: string;
  attachmentFileId?: string;
};
type CaseRow = Parameters<typeof mapSupportCase>[0];
type ReturnRow = Parameters<typeof mapReturnRequest>[0];
type PickupRow = {
  id: string;
  shipmentId: string | null;
  status: string;
  revision: number;
};
type Selection = { id: string; shipmentId: string; revision: number };

function numeric(value: string) {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value))
    throw Error("Select a valid record.");
  return value;
}

async function read<T>(path: string) {
  return (await apiClient.get<{ data: T }>("/api/v1/" + path)).data;
}

function assertSelection(selection: Selection) {
  numeric(selection.id);
  numeric(selection.shipmentId);
  if (!Number.isSafeInteger(selection.revision) || selection.revision < 1)
    throw Error("Refresh the record.");
}

async function cancel(kind: "pickups" | "returns", selection: Selection) {
  assertSelection(selection);
  const path = "/api/v1/" + kind + "/" + selection.id;
  type Response = { data: Selection & { status: string } };
  const { data } = await cancelOnce(
    path,
    () =>
      apiClient.post<Response>(
        path + "/cancel",
        {},
        {
          headers: { "If-Match": String(selection.revision) },
        },
      ),
    kind === "returns" ? () => apiClient.get<Response>(path) : undefined,
  );
  if (
    data?.id !== selection.id ||
    data.shipmentId !== selection.shipmentId ||
    data.status !== "cancelled" ||
    data.revision !== selection.revision + 1
  )
    throw Error("Cancellation unconfirmed. Refresh before continuing.");
  return { ...data, status: "cancelled" as const };
}

const reporting = new Set<string>();
export const localExceptions = {
  async currentPickup(shipmentId: string) {
    numeric(shipmentId);
    const row = await read<PickupRow | null>("pickups/current");
    if (
      !row ||
      row.shipmentId !== shipmentId ||
      !["requested", "scheduled"].includes(row.status)
    )
      return null;
    const selection = { id: row.id, shipmentId, revision: row.revision };
    assertSelection(selection);
    return selection;
  },
  async cancelPickup(selection: Selection) {
    assertSelection(selection);
    const current = await localExceptions.currentPickup(selection.shipmentId);
    if (current?.id !== selection.id || current.revision !== selection.revision)
      throw Error("Pickup changed. Refresh before cancelling.");
    const row = await cancel("pickups", selection);
    return {
      id: row.id,
      shipmentId: row.shipmentId,
      status: row.status,
      revision: row.revision,
    };
  },
  async getReturn(id: string) {
    const row = await read<ReturnRow>("returns/" + numeric(id));
    if (
      row?.id !== id ||
      !row.shipmentId ||
      !row.status ||
      ![
        "requested",
        "approved",
        "in_transit",
        "cancelled",
        "rejected",
        "completed",
      ].includes(row.status)
    )
      throw Error("Return status unavailable.");
    return mapReturnRequest(row);
  },
  async cancelReturn(selection: Selection) {
    assertSelection(selection);
    const current = await localExceptions.getReturn(selection.id);
    if (
      current.shipmentId !== selection.shipmentId ||
      current.status !== "requested" ||
      current.revision !== selection.revision
    )
      throw Error("Return changed. Refresh before cancelling.");
    return mapReturnRequest(await cancel("returns", selection));
  },
  async getCase(id: string) {
    const row = await read<CaseRow>("support/cases/" + numeric(id));
    if (row?.id !== id) throw Error("Case unavailable.");
    return mapSupportCase(row);
  },
  async report({ shipmentId, issue, detail, attachmentFileId }: Report) {
    numeric(shipmentId);
    if (
      !Object.prototype.hasOwnProperty.call(topics, issue) ||
      !detail.trim() ||
      detail.trim().length > 10000 ||
      (attachmentFileId !== undefined &&
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(
          attachmentFileId,
        ))
    )
      throw Error("Check the issue, description and attachment.");
    if (reporting.has(shipmentId))
      throw Error("A report is already being submitted.");
    reporting.add(shipmentId);
    try {
      // Support accepts free text. Resolve the tracking number from the owned shipment.
      const shipment = await read<PortalShipment>("shipments/" + shipmentId);
      if (
        String(shipment?.id) !== shipmentId ||
        shipment.service !== "local" ||
        !shipment.trackingNumber?.trim() ||
        !Array.isArray(shipment.allowedActions) ||
        !shipment.allowedActions.includes("report_issue")
      )
        throw Error("Refresh your local shipment.");
      const subject = topics[issue] + " · " + shipment.trackingNumber;
      if (subject.length > 255)
        throw Error("Contact your branch with this reference.");
      const payload = {
        category: "local-delivery",
        subject,
        detail: detail.trim(),
        shipmentNumber: shipment.trackingNumber,
        ...(attachmentFileId ? { attachmentFileId } : {}),
      };
      const matches = (row: CaseRow) =>
        row?.category === payload.category &&
        row.subject === subject &&
        row.detail === payload.detail &&
        ["open", "in_review"].includes(row.status ?? "") &&
        Array.isArray(row.attachmentFileIds) &&
        row.attachmentFileIds[0] === attachmentFileId;
      let data: CaseRow | undefined;
      try {
        data = (
          await apiClient.post<{ data: CaseRow }>(
            "/api/v1/support/cases",
            payload,
          )
        ).data;
      } catch (error) {
        if (!(error instanceof MobileApiError)) throw error;
        const status = error.options.status;
        if (
          !(status == null
            ? ["TIMEOUT", "NETWORK_UNAVAILABLE"].includes(error.code)
            : status >= 500 && status < 600)
        )
          throw error;
        const active = (await read<CaseRow[]>("support/cases")).filter(matches);
        if (active.length === 1) data = active[0];
      }
      if (!data?.id || !matches(data))
        throw Error("Check support cases before submitting again.");
      numeric(String(data.id));
      return mapSupportCase(data);
    } finally {
      reporting.delete(shipmentId);
    }
  },
};
