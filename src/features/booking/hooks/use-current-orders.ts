import { useIsFocused } from "@react-navigation/native";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { useCustomerQuery } from "@/src/features/data/use-customer-query";
import { fetchOpenOrders } from "@/src/infrastructure/laravel/current-orders";

export function useCurrentOrders() {
  const focused = useIsFocused();
  const { customer } = useCustomerAuth();
  return useCustomerQuery({
    queryKey: ["bookings", "open", customer?.id],
    queryFn: ({ signal }) => fetchOpenOrders(signal),
    enabled: focused,
    staleTime: 10000,
    refetchInterval: focused ? 30000 : false,
  });
}
