import { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";

import { useAccountSettings } from "@/lib/use-cases/use-account-settings";
import type { RecognizedDevice } from "@/lib/domain/account-settings";
import { AppIcon } from "@/ui/app-icon";
import { CustomerConfirmationDialog } from "@/ui/customer-confirmation-dialog";
import { useNwcColors, type NwcPalette } from "@/ui/use-nwc-colors";
import { minimumTouchTarget } from "@/ui/touch-target";
import {
  AppNotice,
  Card,
  IconButton,
  PrimaryButton,
  Screen,
  StatusBadge,
} from "@/ui/nwc-ui";
import { ListSkeleton } from "@/ui/skeleton";

export default function SecurityDataScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);
  const settings = useAccountSettings();
  const [deviceToRevoke, setDeviceToRevoke] = useState<RecognizedDevice | null>(
    null,
  );
  const [confirmExport, setConfirmExport] = useState(false);

  const closeConfirmation = () => {
    setDeviceToRevoke(null);
    setConfirmExport(false);
  };
  const approveAction = async () => {
    const device = deviceToRevoke;
    const shouldExport = confirmExport;
    closeConfirmation();
    if (device) await settings.revokeDevice(device.id);
    else if (shouldExport) await settings.requestDataExport();
  };

  return (
    <Screen>
      <View style={styles.page}>
        <View style={styles.header}>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
          <Text style={styles.headerTitle}>Security & data</Text>
          <View style={styles.headerSpacer} />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.titleBlock}>
            <Text style={styles.title}>Your account controls</Text>
            <Text style={styles.detail}>
              Review devices with access to your account and request a copy of
              your personal data.
            </Text>
          </View>

          {settings.errorMessage ? (
            <AppNotice tone="error" message={settings.errorMessage} />
          ) : null}

          <View style={styles.sectionHeading}>
            <View style={styles.sectionIcon}>
              <AppIcon
                name="shield-check-outline"
                size={20}
                color={nwcColors.foreground}
              />
            </View>
            <View style={styles.sectionCopy}>
              <Text style={styles.sectionTitle}>Recognized devices</Text>
              <Text style={styles.sectionDetail}>
                Sign out devices you no longer use.
              </Text>
            </View>
          </View>
          {settings.status === "loading" ? (
            <ListSkeleton count={2} />
          ) : settings.status === "error" ? (
            <Card style={styles.stateCard}>
              <Text style={styles.detail}>
                Device details could not be loaded.
              </Text>
              <PrimaryButton
                label="Try again"
                onPress={() => void settings.refresh()}
              />
            </Card>
          ) : settings.devices.length ? (
            <View style={styles.deviceList}>
              {settings.devices.map((device) => (
                <Card key={device.id} style={styles.deviceCard}>
                  <View style={styles.deviceIcon}>
                    <AppIcon
                      name="cellphone-link"
                      size={20}
                      color={nwcColors.foreground}
                    />
                  </View>
                  <View style={styles.deviceCopy}>
                    <Text style={styles.deviceName}>{device.name}</Text>
                    <Text style={styles.sectionDetail}>{device.detail}</Text>
                  </View>
                  {device.current ? (
                    <StatusBadge label="This device" tone="success" />
                  ) : (
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${device.name}`}
                      onPress={() => setDeviceToRevoke(device)}
                      style={[styles.removeAction, minimumTouchTarget]}
                    >
                      <Text style={styles.removeActionText}>Remove</Text>
                    </TouchableOpacity>
                  )}
                </Card>
              ))}
            </View>
          ) : (
            <Card style={styles.stateCard}>
              <Text style={styles.detail}>
                No recognized devices are listed.
              </Text>
            </Card>
          )}

          <View style={styles.sectionHeading}>
            <View style={styles.sectionIcon}>
              <AppIcon
                name="file-download-outline"
                size={20}
                color={nwcColors.foreground}
              />
            </View>
            <View style={styles.sectionCopy}>
              <Text style={styles.sectionTitle}>Your data</Text>
              <Text style={styles.sectionDetail}>
                Request an export of the personal information associated with
                your account.
              </Text>
            </View>
          </View>
          {settings.dataExportRequested ? (
            <AppNotice
              tone="success"
              message="Your data export request has been recorded."
            />
          ) : (
            <PrimaryButton
              label="Request data export"
              icon="file-download-outline"
              disabled={settings.status === "updating"}
              onPress={() => setConfirmExport(true)}
            />
          )}
        </ScrollView>
        <CustomerConfirmationDialog
          visible={Boolean(deviceToRevoke) || confirmExport}
          title={
            deviceToRevoke ? "Remove this device?" : "Request a data export?"
          }
          detail={
            deviceToRevoke
              ? `${deviceToRevoke.name} will no longer be recognized for your account.`
              : "We will record a request for a copy of the personal data associated with your account."
          }
          approveLabel={deviceToRevoke ? "Remove device" : "Request export"}
          tone={deviceToRevoke ? "danger" : "primary"}
          onDismiss={closeConfirmation}
          onApprove={approveAction}
        />
      </View>
    </Screen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: {
      flex: 1,
      paddingHorizontal: 20,
      paddingTop: 16,
      backgroundColor: nwcColors.background,
    },
    header: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    headerTitle: {
      color: nwcColors.foreground,
      fontSize: 15,
      lineHeight: 20,
      fontFamily: "Poppins_600SemiBold",
    },
    headerSpacer: { width: 44, height: 44 },
    content: { paddingTop: 24, paddingBottom: 42, gap: 18 },
    titleBlock: { gap: 4 },
    title: {
      color: nwcColors.foreground,
      fontSize: 28,
      lineHeight: 36,
      letterSpacing: -0.5,
      fontFamily: "Poppins_600SemiBold",
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_500Medium",
    },
    sectionHeading: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginTop: 8,
    },
    sectionIcon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceNavyTint,
    },
    sectionCopy: { flex: 1, gap: 2 },
    sectionTitle: {
      color: nwcColors.foreground,
      fontSize: 15,
      lineHeight: 20,
      fontFamily: "Poppins_600SemiBold",
    },
    sectionDetail: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_500Medium",
    },
    deviceList: { gap: 9 },
    deviceCard: {
      minHeight: 74,
      padding: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    deviceIcon: {
      width: 40,
      height: 40,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceNavyTint,
    },
    deviceCopy: { minWidth: 0, flex: 1, gap: 2 },
    deviceName: {
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    removeAction: { justifyContent: "center", paddingHorizontal: 8 },
    removeActionText: {
      color: nwcColors.error,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    stateCard: { gap: 10 },
  });
