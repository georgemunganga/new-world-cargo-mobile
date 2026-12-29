import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { Alert, Linking, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AppStateScreen } from "@/src/shared/ui/system/app-state-screen";
import {
  customerPermissions,
  type CustomerPermission,
} from "@/src/domain/permission";

import { useCustomerPermissions } from "@/src/features/auth/hooks/use-customer-permissions";

function validPermission(
  value: string | string[] | undefined,
): value is CustomerPermission {
  return typeof value === "string" && Object.hasOwn(customerPermissions,value);
}

export default function PermissionDetailScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { permission } = useLocalSearchParams<{ permission: string }>();
  const { requestPermission, statuses } = useCustomerPermissions();
  if (!validPermission(permission))
    return (
      <AppStateScreen
        eyebrow="Permission not found"
        title="This setting is unavailable."
        detail="Return to permission controls and choose a supported customer setting."
        icon="alert-circle-outline"
        tone="error"
        primaryLabel="Back to permissions"
        onPrimary={() => router.replace("/permissions" as never)}
      />
    );
  if(permission==="biometrics") return <AppStateScreen eyebrow="Device security" title="Biometric unlock is unavailable" detail="Use your email or phone and password to sign in." icon="fingerprint" tone="info" primaryLabel="Back" onPrimary={()=>router.back()} />;
  const settings=()=>void Linking.openSettings().catch(()=>Alert.alert("Open device settings","Choose Newworld Cargo and review app permissions."));
  const item = customerPermissions[permission];
  const status = statuses[permission];
  if (status === "denied")
    return (
      <View style={styles.page}>
        <AppStateScreen
          eyebrow="Permission unavailable"
          title={`${item.title} is turned off.`}
          detail={`${item.manualAlternative} You can manage access in your device settings.`}
          icon="lock-alert-outline"
          tone="warning"
          primaryLabel="Open device settings"
          onPrimary={settings}
          secondaryLabel="Use manual alternative"
          onSecondary={() => router.back()}
        />
      </View>
    );
  return (
    <View style={styles.page}>
      <AppStateScreen
        eyebrow={status === "granted" ? "Permission enabled" : "Before we ask"}
        title={
          status === "granted"
            ? `${item.title} is ready to use.`
            : `Allow ${item.title.toLowerCase()}?`
        }
        detail={
          status === "granted"
            ? "This permission can be changed at any time in the app settings."
            : item.purpose
        }
        icon={item.icon}
        tone={status === "granted" ? "primary" : "info"}
        primaryLabel={
          status === "granted" ? "Back to permissions" : "Request permission"
        }
        onPrimary={() => {
          if (status !== "granted") void requestPermission(permission);
          router.back();
        }}
        secondaryLabel={
          status === "granted" ? "Manage in device settings" : "Not now"
        }
        onSecondary={() => {
          if (status === "granted") settings();
          else router.back();
        }}
      />
    </View>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: nwcColors.background },
  });
