import { Redirect, type Href } from "expo-router";
import { startupDestination } from "@/src/features/startup/startup-flow";
import { useAppStartup } from "@/src/features/startup/state/app-startup";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";

export default function IndexRedirect() {
  const { customer, isRestoring } = useCustomerAuth();
  const { scenario, hasCompletedOnboarding, isRestoringOnboarding } =
    useAppStartup();
  if (isRestoring || isRestoringOnboarding) return <Redirect href="/startup" />;
  return (
    <Redirect
      href={
        startupDestination(
          scenario,
          Boolean(customer),
          hasCompletedOnboarding,
        ) as Href
      }
    />
  );
}
