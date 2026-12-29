import { Redirect, Tabs } from "expo-router";
import { FloatingCapsuleTabBar } from "@/src/shared/ui/navigation/floating-capsule-tab-bar";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";

export default function CustomerTabLayout() {
  const { customer, isRestoring } = useCustomerAuth();
  if (!isRestoring && !customer) return <Redirect href="/auth/phone" />;
  if (isRestoring) return <Redirect href="/startup" />;
  return (
    <Tabs
      tabBar={(props) => <FloatingCapsuleTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="shipments" options={{ title: "Shipments" }} />
      <Tabs.Screen name="send" options={{ title: "Send", href: null }} />
      <Tabs.Screen name="bills" options={{ title: "Bills" }} />
      <Tabs.Screen name="account" options={{ title: "Account" }} />
    </Tabs>
  );
}
