import { customerQueries } from "@/src/features/data/customer-queries";
import { useCustomerQuery } from "@/src/features/data/use-customer-query";
import { repositories } from "@/src/infrastructure/repositories";
export function useCustomerBilling() {
  const query = useCustomerQuery(customerQueries.invoices);
  return {
    ...query,
    invoices: query.data ?? [],
    status:
      query.status === "success" && !query.data?.length
        ? ("empty" as const)
        : query.status,
    openInvoice: (id: string) => repositories.billing.getInvoice(id),
  };
}
