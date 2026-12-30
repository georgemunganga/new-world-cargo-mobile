import { apiClient } from "@/src/infrastructure/api/client";

type Totals = {
  shipments: number;
  delivered: number;
  pendingBookings: number;
  unpaidInvoices: number;
  awaitingConfirmation: unknown[];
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
    const response = await apiClient.get<{ data: unknown }>(
      "/api/v1/mobile/customer/dashboard",
    );
    return {
      ...dashboardTotals(response.data),
      receipts: pendingReceipts(response.data),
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

export async function confirmReceipt(item: DeliveryProof) {
  const response = await apiClient.post<{
    data: {
      assignmentId: number;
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
    !event.receipt
  )
    throw Error("Check the delivery status before trying again.");
  return event;
}
