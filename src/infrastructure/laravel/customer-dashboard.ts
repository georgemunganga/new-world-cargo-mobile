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
    return dashboardTotals(response.data);
  },
});
