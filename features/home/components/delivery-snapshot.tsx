import { minimumTouchTarget } from "@/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/ui/use-nwc-colors";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { trackingRouteOverview } from "@/lib/maps/tracking-route";
import { NativeMapSurface } from "@/ui/maps/native-map-surface";
import { AppIcon, type AppIconName } from "@/ui/app-icon";
import { statusPresentation } from "@/lib/shipment-status-presentation";

import type { Address, Shipment } from "@/types/cargo";

function point(address: Address) {
  return Number.isFinite(address.latitude) && Number.isFinite(address.longitude)
    ? {
        latitude: address.latitude!,
        longitude: address.longitude!,
        label: address.detail || address.city,
      }
    : null;
}

export function DeliverySnapshot({
  shipment,
  onPress,
}: {
  shipment: Shipment;
  onPress: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);
  const status = statusPresentation[shipment.status];
  const statusLabel = shipment.statusLabel || status.label;
  const statusColor =
    status.tone === "success"
      ? nwcColors.success
      : status.tone === "warning"
        ? nwcColors.warning
        : status.tone === "error"
          ? nwcColors.error
          : nwcColors.info;
  const route = trackingRouteOverview(shipment);
  const origin = point(route.pickup);
  const destination = point(route.destination);

  return (
    <View style={styles.card}>
      <NativeMapSurface
        height={148}
        origin={origin}
        destination={destination}
        progress={0}
        completed={false}
        routeMode={shipment.service === "import" ? "direct" : "road"}
        requestCurrentLocation={false}
        showControls={false}
      />
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Open shipment ${shipment.reference}. ${statusLabel}. ${shipment.pickup.city} to ${shipment.destination.city}.`}
        onPress={onPress}
        activeOpacity={0.76}
        style={[styles.overlay, minimumTouchTarget]}
      >
        <View style={styles.copy}>
          <View style={styles.topRow}>
            <Text style={styles.reference}>{shipment.reference}</Text>
            <View style={styles.status}>
              <AppIcon
                name={status.icon as AppIconName}
                size={13}
                color={statusColor}
              />
              <Text style={[styles.statusText, { color: statusColor }]}>
                {statusLabel}
              </Text>
            </View>
          </View>
          <Text style={styles.route}>
            {shipment.pickup.city} → {shipment.destination.city}
          </Text>
          <Text style={styles.detail}>
            {route.approximate
              ? "Route overview · Open tracking"
              : "Shipment route · Open tracking"}
          </Text>
        </View>
        <AppIcon name="arrow-top-right" size={19} color={nwcColors.info} />
      </TouchableOpacity>
    </View>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    card: {
      position: "relative",
      overflow: "hidden",
      gap: 7,
      borderWidth: 1,
      borderColor: nwcColors.border,
      borderRadius: 12,
      backgroundColor: nwcColors.surfaceRaised,
    },
    overlay: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      minHeight: 68,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderTopWidth: 1,
      borderTopColor: nwcColors.border,
      backgroundColor: nwcColors.surface,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    copy: { flex: 1, minWidth: 0, gap: 2 },
    topRow: {
      minWidth: 0,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    reference: {
      flex: 1,
      minWidth: 0,
      flexShrink: 1,
      flexWrap: "wrap",
      lineHeight: 18,
      fontFamily: "Poppins_700Bold",
      fontSize: 12,
      color: nwcColors.foreground,
    },
    status: {
      maxWidth: "55%",
      minWidth: 0,
      flexShrink: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      borderRadius: 8,
      paddingHorizontal: 7,
      paddingVertical: 4,
      backgroundColor: nwcColors.surfaceRaised,
    },
    statusText: {
      minWidth: 0,
      flexShrink: 1,
      flexWrap: "wrap",
      fontSize: 9,
      lineHeight: 13,
      fontFamily: "Poppins_600SemiBold",
    },
    route: {
      minWidth: 0,
      flexShrink: 1,
      flexWrap: "wrap",
      color: nwcColors.foreground,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_600SemiBold",
    },
    detail: {
      flexShrink: 1,
      flexWrap: "wrap",
      lineHeight: 13,
      fontSize: 9,
      fontFamily: "Poppins_500Medium",
      color: nwcColors.muted,
    },
  });
