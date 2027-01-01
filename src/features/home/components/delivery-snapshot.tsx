import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { trackingRouteOverview } from "@/src/domain/navigation/tracking-route";
import { NativeMapSurface } from "@/src/features/navigation/maps/native-map-surface";
import { AppIcon } from "@/src/shared/ui/app-icon";

import type { Address, Shipment } from "@/src/domain/cargo";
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

  const route = trackingRouteOverview(shipment);
  const origin = point(route.pickup),
    destination = point(route.destination);
  return (
    <View style={styles.card}>
      <View pointerEvents="none">
        <NativeMapSurface
          height={172}
          origin={origin}
          destination={destination}
          progress={0}
          completed={false}
          routeMode={shipment.service === "import" ? "direct" : "road"}
          requestCurrentLocation={false}
          showControls={false}
        />
      </View>
      <TouchableOpacity
        accessible={false}
        style={StyleSheet.absoluteFill}
        onPress={onPress}
      />
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={"Open shipment " + shipment.reference}
        onPress={onPress}
        style={[styles.overlay, minimumTouchTarget]}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.reference}>{shipment.reference}</Text>
          <Text style={styles.detail}>
            {origin || destination
              ? route.approximate
                ? "Route overview · View tracking"
                : "View shipment tracking"
              : "Shipment locations not yet available"}
          </Text>
        </View>
        <AppIcon
          name="arrow-top-right"
          size={22}
          color={nwcColors.foreground}
        />
      </TouchableOpacity>
    </View>
  );
}
const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    card: {
      borderWidth: 1,
      borderColor: nwcColors.border,
      borderRadius: 26,
      overflow: "hidden",
      backgroundColor: nwcColors.surfaceRaised,
    },
    overlay: {
      borderWidth: 1,
      borderColor: nwcColors.border,
      margin: 10,
      marginTop: 0,
      minHeight: 54,
      borderRadius: 14,
      padding: 10,
      backgroundColor: nwcColors.surface,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    reference: {
      lineHeight: 23,
      fontFamily: "Poppins_700Bold",
      fontSize: 16,
      color: nwcColors.foreground,
    },
    detail: { lineHeight: 18, fontSize: 11, color: nwcColors.muted },
  });
