import { LocalWaitingMap } from "@/src/features/booking/components/local-waiting-map";
import {
  TrackingReferenceActions,
  TrackingContactCard,
  TrackingActionList,
  TrackingHistoryPanel,
} from "@/src/features/tracking/components/tracking-cards";
import { getLiveTrackingHistory } from "@/src/domain/tracking/live-tracking-history";
import { useState, useEffect } from "react";
import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { TrackingSkeleton } from "@/src/shared/ui/skeleton";
import {
  Linking,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router, useLocalSearchParams } from "expo-router";
import { ShipmentTrackingScreen } from "@/src/features/tracking/components/shipment-tracking-screen";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { PrimaryButton, Screen } from "@/src/shared/ui/nwc-ui";
import { toUiShipment } from "@/src/features/tracking/shipment-ui-mapper";

import { useCustomerShipment } from "@/src/features/tracking/hooks/use-customer-shipment";

export default function LiveTrackingScreen() {
  const { shipmentId } = useLocalSearchParams<{ shipmentId: string }>();
  const [history, setHistory] = useState(true);
  const shipmentState = useCustomerShipment(shipmentId, {
    pollIntervalMs: 15000,
  });
  const shipment = shipmentState.shipment
    ? toUiShipment(shipmentState.shipment)
    : null;
  // Keep the mounted sheet until the customer dismisses the cancellation receipt.
  const [activeId, setActiveId] = useState<string>();
  useEffect(() => {
    if (shipment?.status === "pending") setActiveId(shipment.id);
  }, [shipment?.id, shipment?.status]);
  if (!shipment)
    return (
      <TrackingStateScreen
        status={shipmentState.status}
        message={shipmentState.errorMessage}
        onRetry={shipmentState.refresh}
      />
    );
  if (
    shipmentState.shipment?.service === "intercity" ||
    (shipmentState.shipment?.service === "local" &&
      (!["delivered", "cancelled", "failed"].includes(shipment.status) ||
        (shipment.status === "cancelled" && activeId === shipment.id)))
  ) {
    return (
      <LocalWaitingMap
        shipmentId={shipmentId}
        resumed={shipment}
        busy={false}
        onHome={() =>
          router.canGoBack() ? router.back() : router.replace("/" as never)
        }
        onOpen={() =>
          router.push(
            ((shipment.service === "intercity" &&
            !["delivered", "failed", "cancelled"].includes(shipment.status)
              ? "/orders/"
              : "/shipments/") + shipment.id) as never,
          )
        }
      >
        <TrackingReferenceActions reference={shipment.reference} />
        {shipment.trackingContact && (
          <TrackingContactCard
            contact={shipment.trackingContact}
            onCall={() =>
              void Linking.openURL("tel:" + shipment.trackingContact?.phone)
            }
            onMessage={() =>
              router.push({
                pathname: "/support",
                params: { delivery: shipment.reference },
              })
            }
          />
        )}
        <TrackingActionList
          onOrder={() => router.push(("/orders/" + shipment.id) as never)}
          onPayment={() => router.push("/bills" as never)}
          onSupport={() =>
            router.push({
              pathname: "/support",
              params: { delivery: shipment.reference },
            })
          }
          onPickup={
            shipment.status === "pending" && !shipment.id.startsWith("booking-")
              ? () => router.push(("/pickups/" + shipment.id) as never)
              : undefined
          }
          onDelivery={
            shipment.status === "out_for_delivery"
              ? () =>
                  router.push(
                    ("/shipments/" + shipment.id + "/manage") as never,
                  )
              : undefined
          }
        />
        {shipment.trackingEvents?.length ? (
          <TrackingHistoryPanel
            events={getLiveTrackingHistory(shipment)}
            open={history}
            onToggle={() => setHistory(!history)}
          />
        ) : null}
      </LocalWaitingMap>
    );
  }
  return (
    <ShipmentTrackingScreen
      shipment={shipment}
      isStale={shipmentState.isStale}
      onRefresh={shipmentState.refresh}
      customerActions
    />
  );
}

function TrackingStateScreen({
  status,
  message,
  onRetry,
}: {
  status: "idle" | "loading" | "success" | "not-found" | "error";
  message?: string;
  onRetry: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  if (status === "loading" || status === "idle")
    return (
      <Screen>
        <ScrollView>
          <View style={{ padding: 16 }}>
            <RoundControl
              label="Go back"
              icon="arrow-left"
              onPress={() => router.back()}
            />
          </View>
          <TrackingSkeleton />
        </ScrollView>
      </Screen>
    );
  const isError = status === "error";
  const title = isError ? "Tracking could not load" : "Shipment not found";
  const detail = isError
    ? message || "Try again when your connection is stable."
    : "Check the shipment reference and try again.";
  return (
    <Screen>
      <View style={styles.statePage}>
        <View style={styles.stateIcon}>
          <AppIcon
            name={isError ? "alert-circle-outline" : "package-variant"}
            size={30}
            color={nwcColors.primaryInk}
          />
        </View>
        <Text style={styles.stateTitle}>{title}</Text>
        <Text style={styles.stateDetail}>{detail}</Text>
        {isError ? <PrimaryButton label="Try again" onPress={onRetry} /> : null}
      </View>
    </Screen>
  );
}

function RoundControl({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: Parameters<typeof AppIcon>[0]["name"];
  onPress: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      activeOpacity={0.74}
      onPress={onPress}
      style={[styles.roundControl, minimumTouchTarget]}
    >
      <AppIcon name={icon} size={24} color={nwcColors.primaryInk} />
    </TouchableOpacity>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: nwcColors.background },
    mapArea: { height: 328, position: "relative" },
    mapHeader: {
      position: "absolute",
      left: 20,
      right: 20,
      top: 15,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    headerActions: { flexDirection: "row", gap: 10 },
    roundControl: {
      width: 52,
      height: 52,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,255,255,0.96)",
      borderWidth: 1,
      borderColor: nwcColors.border,
    },
    content: {
      paddingHorizontal: 24,
      paddingTop: 16,
      paddingBottom: 42,
      gap: 20,
    },
    trackingNote: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_500Medium",
      textAlign: "center",
      paddingHorizontal: 14,
      paddingTop: 2,
    },
    freshness: {
      minHeight: 38,
      borderRadius: 13,
      paddingHorizontal: 11,
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      backgroundColor: nwcColors.surfaceRaised,
    },
    freshnessStale: { backgroundColor: nwcColors.surfaceRaised },
    freshnessText: {
      flex: 1,
      color: nwcColors.success,
      fontSize: 10,
      lineHeight: 15,
      fontFamily: "Poppins_700Bold",
    },
    freshnessTextStale: { color: nwcColors.warning },
    statePage: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 30,
      gap: 9,
      backgroundColor: nwcColors.background,
    },
    stateIcon: {
      width: 68,
      height: 68,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
      marginBottom: 6,
    },
    stateTitle: {
      color: nwcColors.foreground,
      fontSize: 23,
      lineHeight: 29,
      fontFamily: "Poppins_600SemiBold",
      textAlign: "center",
    },
    stateDetail: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "Poppins_500Medium",
      textAlign: "center",
    },
  });
