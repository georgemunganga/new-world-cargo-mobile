import { NwcWordmark } from "@/src/shared/ui/nwc-wordmark";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { CustomerDataProvider } from "@/src/features/data/customer-data-provider";
import { Stack } from "expo-router";
import { useEffect, useState } from "react";
import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/poppins";
import { StatusBar } from "expo-status-bar";
import * as ScreenOrientation from "expo-screen-orientation";
import { Platform, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider } from "@/src/shared/runtime/theme-provider";
import { BookingDraftProvider } from "@/src/features/booking/state/booking-draft";
import {
  CustomerAuthProvider,
  useCustomerAuth,
} from "@/src/features/auth/state/customer-auth";
import { ServiceSignals } from "@/src/features/tracking/components/service-signal";
import { AppStartupProvider } from "@/src/features/startup/state/app-startup";
import { CustomerPermissionProvider } from "@/src/features/auth/hooks/use-customer-permissions";
import { CustomerBillingAccountProvider } from "@/src/features/billing/state/customer-billing-account";
import { NotificationPreferenceProvider } from "@/src/features/notifications/state/notification-preferences";
import { shouldLoadBundledPoppins } from "@/src/features/startup/startup-font-policy";
import { analytics } from "@/src/infrastructure/observability/analytics";
import { ConnectionProvider } from "./connection-provider";
import { AppToastProvider } from "@/src/shared/ui/app-toast";

export { StartupErrorScreen as ErrorBoundary } from "@/src/bootstrap/startup-error-screen";

const poppinsFonts = {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
};

export default function RootLayout() {
  if (shouldLoadBundledPoppins(Platform.OS)) return <NativeFontRoot />;
  return <WebFontRoot />;
}

function WebFontRoot() {
  // Register the same bundled faces in the browser without gating app startup.
  useFonts(poppinsFonts);
  return <AppRoot />;
}

function NativeFontRoot() {
  // Native ships Poppins with the binary. It is intentionally never awaited, so startup remains responsive.
  useFonts(poppinsFonts);
  return <AppRoot />;
}

function AppRoot() {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    analytics.track("app_opened");
    if (Platform.OS !== "web") {
      void ScreenOrientation.lockAsync(
        ScreenOrientation.OrientationLock.PORTRAIT_UP,
      ).catch((error) => {
        if (__DEV__)
          console.warn("[NWC UI] Could not lock screen orientation", error);
      });
    }
    const timer = setTimeout(() => setShowSplash(false), 1800);
    return () => clearTimeout(timer);
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ConnectionProvider><AppToastProvider>
          <ThemeProvider>
            <AppStartupProvider>
              <CustomerAuthProvider>
                <CustomerDataProvider>
                  <CustomerPermissionProvider>
                    <CustomerBillingAccountProvider>
                      <NotificationPreferenceProvider>
                        <BookingDraftProvider>
                          <StatusBar style={showSplash ? "light" : "dark"} />
                          <ServiceSignals><SessionRoutes /></ServiceSignals>
                        </BookingDraftProvider>
                      </NotificationPreferenceProvider>
                    </CustomerBillingAccountProvider>
                  </CustomerPermissionProvider>
                </CustomerDataProvider>
              </CustomerAuthProvider>
            </AppStartupProvider>
          </ThemeProvider>
        </AppToastProvider></ConnectionProvider>
      </SafeAreaProvider>
      {showSplash ? <LaunchSplash /> : null}
    </GestureHandlerRootView>
  );
}

function LaunchSplash() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <View style={styles.splash}>
      <NwcWordmark style={styles.splashLogo} />
    </View>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    splash: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 1000,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    splashContent: { alignItems: "center", justifyContent: "center" },
    splashLogo: {
      width: 168,
      height: 67.2,
      tintColor: nwcColors.brandNavy,
    },
  });

function SessionRoutes() {
  const { customer, isRestoring } = useCustomerAuth();
  if (isRestoring) return <LaunchSplash />;
  return (
    <Stack screenOptions={{ headerShown: false, animation: "fade" }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={Boolean(customer)}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="account/delete" />
        <Stack.Screen name="account/payment-methods" />
        <Stack.Screen name="account/profile" />
        <Stack.Screen name="account/recipients" />
        <Stack.Screen name="account/recovery" />
        <Stack.Screen name="account/saved-places" />
        <Stack.Screen name="account/settings" />
        <Stack.Screen name="address-search" />
        <Stack.Screen name="bills/[invoiceId]" />
        <Stack.Screen name="bills/deposit" />
        <Stack.Screen name="bills/payment-status" />
        <Stack.Screen name="bills/payment" />
        <Stack.Screen name="bills/receipt" />
        <Stack.Screen name="bills/receipts" />
        <Stack.Screen name="bills/wallet" />
        <Stack.Screen name="bookings/drafts" />
        <Stack.Screen name="custom/confirmation" />
        <Stack.Screen name="custom/details" />
        <Stack.Screen name="custom/review" />
        <Stack.Screen name="custom/route" />
        <Stack.Screen name="import/cargo" />
        <Stack.Screen name="import/confirmation" />
        <Stack.Screen name="import/consignee" />
        <Stack.Screen name="import/method" />
        <Stack.Screen name="import/review" />
        <Stack.Screen name="import/route" />
        <Stack.Screen name="intercity/cargo" />
        <Stack.Screen name="intercity/confirmation" />
        <Stack.Screen name="intercity/contacts" />
        <Stack.Screen name="intercity/fulfilment" />
        <Stack.Screen name="intercity/review" />
        <Stack.Screen name="intercity/route" />
        <Stack.Screen name="local-delivery/confirmation" />
        <Stack.Screen name="local-delivery/contacts" />
        <Stack.Screen name="local-delivery/parcel" />
        <Stack.Screen name="local-delivery/review" />
        <Stack.Screen name="local-delivery/route" />
        <Stack.Screen name="local-delivery/schedule" />
        <Stack.Screen name="notifications/preferences" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="orders/[shipmentId]" />
        <Stack.Screen name="permissions/[permission]" />
        <Stack.Screen name="permissions/index" />
        <Stack.Screen name="pickups/[shipmentId]" />
        <Stack.Screen name="returns/[shipmentId]" />
        <Stack.Screen name="returns/index" />
        <Stack.Screen name="shipments/[shipmentId]/manage" />
        <Stack.Screen name="shipments/[shipmentId]" />
      </Stack.Protected>
      <Stack.Protected guard={false}>
        <Stack.Screen name="bills/payment-states" />
        <Stack.Screen name="dev/app-states" />
        <Stack.Screen name="dev/device-review" />
        <Stack.Screen name="dev/theme-lab" />
      </Stack.Protected>
    </Stack>
  );
}
