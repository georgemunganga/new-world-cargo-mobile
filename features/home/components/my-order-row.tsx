import { minimumTouchTarget } from "@/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/ui/use-nwc-colors";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { AppIcon, type AppIconName } from "@/ui/app-icon";
import { statusPresentation } from "@/lib/shipment-status-presentation";

import type { Shipment } from "@/types/cargo";

export function MyOrderRow({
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
  const statusIcon: AppIconName = status.icon as AppIconName;
  const colors =
    status.tone === "success"
      ? { backgroundColor: nwcColors.surfaceRaised, color: nwcColors.success }
      : status.tone === "warning"
        ? { backgroundColor: nwcColors.surfaceRaised, color: nwcColors.warning }
        : { backgroundColor: nwcColors.surfaceRaised, color: nwcColors.info };
  const originCode =
    shipment.pickup.city === "China"
      ? "CN"
      : shipment.pickup.city === "Dubai"
        ? "AE"
        : "ZM";
  const destinationCode =
    shipment.destination.city === "Zambia" ||
    shipment.destination.city === "Lusaka"
      ? "ZM"
      : shipment.destination.city === "Johannesburg"
        ? "ZA"
        : "ZM";
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`Open shipment ${shipment.reference}`}
      accessibilityHint={`${statusLabel}. ${shipment.pickup.city} to ${shipment.destination.city}`}
      onPress={onPress}
      activeOpacity={0.72}
      style={[styles.row, minimumTouchTarget]}
    >
      <View style={styles.routeMarks}>
        <View
          style={[
            styles.countryMark,
            originCode === "CN" && styles.china,
            originCode === "AE" && styles.uae,
          ]}
        >
          <Text style={styles.countryCode}>{originCode}</Text>
        </View>
        <AppIcon name="arrow-right" size={15} color={nwcColors.muted} />
        <View
          style={[
            styles.countryMark,
            destinationCode === "ZM" ? styles.zambia : styles.southAfrica,
          ]}
        >
          <Text style={styles.countryCode}>{destinationCode}</Text>
        </View>
      </View>
      <View style={styles.copy}>
        <Text style={styles.route}>
          {shipment.pickup.city} → {shipment.destination.city}
        </Text>
        <Text style={styles.reference}>
          Order {shipment.reference.replace("NWC-", "NT-")}
        </Text>
      </View>
      <View
        style={[styles.status, { backgroundColor: colors.backgroundColor }]}
      >
        <AppIcon name={statusIcon} size={12} color={colors.color} />
        <Text style={[styles.statusText, { color: colors.color }]}>
          {statusLabel}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    row: {
      borderRadius: 0,
      borderWidth: 0,
      backgroundColor: nwcColors.background,
      minHeight: 68,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 9,
      borderBottomWidth: 1,
      borderBottomColor: nwcColors.border,
      paddingVertical: 14,
    },
    routeMarks: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingTop: 2,
    },
    countryMark: {
      height: 28,
      minWidth: 28,
      paddingHorizontal: 4,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.tintD9E9B5,
    },
    china: { backgroundColor: nwcColors.tintE94A4A },
    uae: { backgroundColor: nwcColors.tint2FA563 },
    zambia: { backgroundColor: nwcColors.tint5C9E4B },
    southAfrica: { backgroundColor: nwcColors.tint2E8B72 },
    countryCode: {
      color: nwcColors.white,
      fontSize: 8,
      lineHeight: 11,
      fontFamily: "Poppins_600SemiBold",
    },
    copy: { flex: 1, minWidth: 0, gap: 1 },
    route: {
      minWidth: 0,
      flexShrink: 1,
      flexWrap: "wrap",
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    reference: {
      minWidth: 0,
      flexShrink: 1,
      flexWrap: "wrap",
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_600SemiBold",
    },
    status: {
      minWidth: 0,
      maxWidth: 98,
      minHeight: 27,
      flexShrink: 1,
      alignSelf: "flex-start",
      borderRadius: 9,
      paddingHorizontal: 7,
      paddingVertical: 5,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 4,
    },
    statusText: {
      minWidth: 0,
      flexShrink: 1,
      flexWrap: "wrap",
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_600SemiBold",
    },
  });
