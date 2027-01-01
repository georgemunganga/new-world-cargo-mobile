import { apiClient } from "@/src/infrastructure/api/client";

import { deliveryStages } from "@/src/domain/tracking/delivery-stages";
type Totals = {
  deliveryStages?: unknown;
  shipments: number;
  delivered: number;
  pendingBookings: number;
  unpaidInvoices: number;
  awaitingConfirmation: unknown[];
  locationAssignments?: { id: number; shipmentId: number; state: string }[];
};

export function dashboardTotals(value: unknown) {
  const data = value as Totals;
  if (
    !Array.isArray(data?.awaitingConfirmation) ||
    ![
      data.shipments,
      data.delivered,
      data.pendingBookings,
      data.unpaidInvoices,
    ].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    data.delivered > data.shipments
  )
    throw new Error("Invalid dashboard response");
  return {
    shipments: data.shipments,
    delivered: data.delivered,
    pendingBookings: data.pendingBookings,
    unpaidInvoices: data.unpaidInvoices,
    awaiting: data.awaitingConfirmation.length,
  };
}

export const customerDashboardQuery = (id?: string | number) => ({
  queryKey: ["customer-dashboard", id],
  enabled: id != null,
  staleTime: 30000,
  queryFn: async () => {
    const response = await apiClient.get<{ data: Totals }>(
      "/api/v1/mobile/customer/dashboard",
    );
    return {
      ...dashboardTotals(response.data),
      stages: deliveryStages(response.data.deliveryStages),
      receipts: pendingReceipts(response.data),
      stops: Array.isArray(response.data.locationAssignments)
        ? response.data.locationAssignments
            .filter(
              (row) =>
                Number.isSafeInteger(row?.id) &&
                row.id > 0 &&
                Number.isSafeInteger(row.shipmentId) &&
                row.shipmentId > 0 &&
                ["assigned", "in_transit"].includes(row.state),
            )
            .map(({ id, shipmentId, state }) => ({ id, shipmentId, state }))
        : [],
    };
  },
});

export type DeliveryProof = {
  id: number;
  revision: number;
  code: string;
  shipmentId: number;
};
export function pendingReceipts(value: unknown) {
  const list = (value as Totals).awaitingConfirmation;
  return list
    .filter((entry): entry is DeliveryProof => {
      const item = entry as DeliveryProof;
      return (
        [item?.id, item?.revision, item?.shipmentId].every(
          (n) => Number.isSafeInteger(n) && n > 0,
        ) &&
        typeof item.code === "string" &&
        !!item.code.trim()
      );
    })
    .map(({ id, revision, code, shipmentId }) => ({
      id,
      revision,
      code,
      shipmentId,
    }));
}

const confirming = new Set<number>();

export async function confirmReceipt(item: DeliveryProof, client = apiClient) {
  if (
    !pendingReceipts({ awaitingConfirmation: [item] }).length ||
    item.revision > 2147483647
  )
    throw Error("Refresh the delivery before confirming.");
  if (confirming.has(item.id)) throw Error("Confirmation already in progress.");
  const proof = { ...item };
  confirming.add(proof.id);
  try {
    return await sendConfirmation(proof, client);
  } finally {
    confirming.delete(proof.id);
  }
}

async function sendConfirmation(item: DeliveryProof, client: typeof apiClient) {
  const response = await client.post<{
    data: {
      assignmentId: number;
      actor: string;
      revision: number;
      receipt: string;
      state: string;
      action: string;
    };
  }>(`/api/v1/mobile/customer/assignments/${item.id}/confirm`, {
    received: true,
    revision: item.revision,
  });
  const event = response.data;
  if (
    event?.assignmentId !== item.id ||
    event.state !== "delivered" ||
    event.action !== "confirm" ||
    event.actor !== "customer" ||
    event.revision !== item.revision + 1 ||
    typeof event.receipt !== "string" ||
    !event.receipt.trim()
  )
    throw Error("Check the delivery status before trying again.");
  return event;
}
