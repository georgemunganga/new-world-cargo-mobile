import { customerQueries } from "@/src/features/data/customer-queries";
import { useCustomerQuery } from "@/src/features/data/use-customer-query";

export function useCustomerShipments() {
  const query = useCustomerQuery(customerQueries.shipments);
  return {
    ...query,
    shipments: query.data ?? [],
    status:
      query.status === "success" && !query.data?.length
        ? ("empty" as const)
        : query.status,
  };
}
