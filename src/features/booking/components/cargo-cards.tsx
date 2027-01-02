import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import {
  Image,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
  type GestureResponderEvent,
  type ImageSourcePropType,
} from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { AppIcon, type AppIconName } from "@/src/shared/ui/app-icon";
import { statusPresentation } from "@/src/features/tracking/shipment-status-presentation";

import type { ServiceType, Shipment } from "@/src/domain/cargo";

const serviceInfo: Record<
  ServiceType,
  { label: string; detail: string; icon: AppIconName }
> = {
  import: {
    label: "Import Cargo",
    detail: "Outside Zambia to Zambia",
    icon: "airplane",
  },
  intercity: {
    label: "City-to-City Katundu",
    detail: "One Zambian city to another",
    icon: "truck-fast-outline",
  },
  local: {
    label: "Local Delivery",
    detail: "Pickup and delivery within your city",
    icon: "map-marker-path",
  },
};

export function ServiceCard({
  service,
  onPress,
  status = "available",
  image,
}: {
  service: ServiceType;
  onPress?: (event: GestureResponderEvent) => void;
  status?: "available" | "next";
  image?: ImageSourcePropType;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const item = serviceInfo[service];
  const active = status === "available" && onPress;
  const body = (
    <>
      <View style={styles.serviceRail}>
        <Text style={styles.serviceNumber}>
          {service === "local" ? "01" : service === "intercity" ? "02" : "03"}
        </Text>
        <AppIcon name={item.icon} size={22} color={nwcColors.foreground} />
      </View>
      <View style={styles.serviceCopy}>
        <Text style={styles.serviceTitle}>{item.label}</Text>
        <Text style={styles.serviceDetail}>{item.detail}</Text>
      </View>
      {image ? (
        <Image
          source={image}
          resizeMode="contain"
          style={[
            styles.serviceArtwork,
            service === "local" && styles.localArtwork,
          ]}
        />
      ) : null}
      <View style={styles.serviceEnd}>
        {status === "next" ? (
          <Text style={styles.nextLabel}>Coming soon</Text>
        ) : (
          <AppIcon
            name="arrow-top-right"
            size={20}
            color={nwcColors.foreground}
          />
        )}
      </View>
    </>
  );
  if (active)
    return (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Start ${item.label}`}
        accessibilityHint={item.detail}
        activeOpacity={0.78}
        onPress={onPress}
        style={[minimumTouchTarget, styles.serviceCard]}
      >
        {body}
      </TouchableOpacity>
    );
  return (
    <View
      accessibilityRole="text"
      style={[styles.serviceCard, styles.serviceCardInactive]}
    >
      {body}
    </View>
  );
}

export function ShipmentCard({
  category,
  shipment,
  onPress,
}: {
  category?: { label: string; service: ServiceType | "custom" };
  shipment: Shipment;
  onPress: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const presentation = statusPresentation[shipment.status];
  const statusLabel = shipment.statusLabel || presentation.label;
  const kind = category?.service ?? shipment.service;
  const service =
    kind === "custom"
      ? {
          label: "Custom Request",
          icon: "package-variant-closed-check" as const,
        }
      : (serviceInfo[kind] ?? serviceInfo.local);
  const label = category?.label ?? service.label;
  const isImport = kind === "import";
  const dated =
    category &&
    (shipment.id.startsWith("booking-") ||
      ["delivered", "cancelled", "failed"].includes(shipment.status));
  const date = Date.parse(shipment.updatedAt ?? "");
  const footer = dated
    ? Number.isFinite(date)
      ? new Date(date).toLocaleDateString()
      : shipment.reference
    : shipment.eta;
  const footerLabel = dated
    ? Number.isFinite(date)
      ? "Last updated"
      : "Reference"
    : "Estimated arrival";
  const isDark = !isImport;
  const foreground = isDark ? nwcColors.white : nwcColors.primaryInk;
  const muted = isDark ? nwcColors.tintB8C8D0 : nwcColors.tint4A4A45;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open shipment ${shipment.reference}`}
      accessibilityHint={`${label}. ${statusLabel}. ${footerLabel} ${footer}`}
      onPress={onPress}
      style={({ pressed }) => [
        [styles.shipmentButton, pressed && styles.shipmentButtonPressed],
        minimumTouchTarget,
      ]}
    >
      <View
        style={[
          styles.shipmentCard,
          isImport ? styles.airCard : styles.seaCard,
        ]}
      >
        <View
          pointerEvents="none"
          style={[styles.cardHalo, isImport ? styles.airHalo : styles.seaHalo]}
        />
        <View style={styles.shipmentHeader}>
          <View
            style={[
              styles.serviceTag,
              isDark ? styles.serviceTagDark : styles.serviceTagLight,
            ]}
          >
            <AppIcon
              name={service.icon}
              size={13}
              color={isDark ? nwcColors.primary : nwcColors.primaryInk}
            />
            <Text style={[styles.serviceTagText, { color: foreground }]}>
              {label}
            </Text>
          </View>
          <View
            style={[
              styles.statusChip,
              isDark ? styles.statusChipDark : styles.statusChipLight,
            ]}
          >
            <AppIcon
              name={presentation.icon as AppIconName}
              size={13}
              color={isDark ? nwcColors.primaryInk : nwcColors.white}
            />
            <Text
              style={[
                styles.statusText,
                { color: isDark ? nwcColors.primaryInk : nwcColors.white },
              ]}
            >
              {statusLabel}
            </Text>
          </View>
        </View>
        <View style={styles.shipmentLead}>
          <Text style={[styles.shipmentReference, { color: muted }]}>
            {shipment.reference}
          </Text>
          <Text style={[styles.shipmentTitle, { color: foreground }]}>
            {shipment.title}
          </Text>
        </View>
        <View
          style={[
            styles.shipmentRoute,
            {
              borderTopColor: isDark
                ? nwcColors.tint2B4A60
                : nwcColors.tintD6A72D,
            },
          ]}
        >
          <View style={styles.endpoint}>
            <Text style={[styles.endpointLabel, { color: muted }]}>From</Text>
            <Text
              style={[styles.endpointText, { color: foreground }]}
              numberOfLines={1}
            >
              {shipment.pickup.area}
            </Text>
          </View>
          <View style={styles.routeConnector}>
            <View
              style={[
                styles.routeStart,
                {
                  backgroundColor: isDark
                    ? nwcColors.primary
                    : nwcColors.primaryInk,
                },
              ]}
            />
            <View
              style={[
                styles.routeLine,
                {
                  backgroundColor: isDark
                    ? nwcColors.tint7891A0
                    : nwcColors.tint6E5926,
                },
              ]}
            />
            <View
              style={[
                styles.routeEnd,
                isDark ? styles.routeEndDark : styles.routeEndLight,
              ]}
            />
          </View>
          <View style={[styles.endpoint, styles.destinationEndpoint]}>
            <Text style={[styles.endpointLabel, { color: muted }]}>To</Text>
            <Text
              style={[styles.endpointText, { color: foreground }]}
              numberOfLines={1}
            >
              {shipment.destination.area}
            </Text>
          </View>
        </View>
        <View
          style={[
            styles.shipmentFooter,
            {
              borderTopColor: isDark
                ? nwcColors.tint2B4A60
                : nwcColors.tintD6A72D,
            },
          ]}
        >
          <View style={styles.etaGroup}>
            <Text style={[styles.etaLabel, { color: muted }]}>
              {footerLabel}
            </Text>
            <Text style={[styles.etaText, { color: foreground }]}>
              {footer}
            </Text>
          </View>
          <View
            style={[
              styles.openControl,
              isDark ? styles.openControlDark : styles.openControlLight,
            ]}
          >
            <AppIcon
              name="arrow-top-right"
              size={18}
              color={isDark ? nwcColors.primaryInk : nwcColors.brandNavy}
            />
          </View>
        </View>
      </View>
      <View
        pointerEvents="none"
        style={[
          styles.cardLayer,
          isDark ? styles.cardLayerDark : styles.cardLayerLight,
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.cardLayer,
          styles.cardLayerBack,
          isDark ? styles.cardLayerBackDark : styles.cardLayerBackLight,
        ]}
      />
    </Pressable>
  );
}

export function ActionRequiredCard({
  title,
  detail,
  onPress,
}: {
  title: string;
  detail: string;
  onPress: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={detail}
      onPress={onPress}
      activeOpacity={0.8}
      style={[styles.actionCard, minimumTouchTarget]}
    >
      <View style={styles.actionIcon}>
        <AppIcon
          name="alert-circle-outline"
          size={22}
          color={nwcColors.warning}
        />
      </View>
      <View style={styles.actionCopy}>
        <Text style={styles.actionTitle}>{title}</Text>
        <Text style={styles.actionDetail}>{detail}</Text>
      </View>
      <AppIcon name="chevron-right" size={22} color={nwcColors.foreground} />
    </TouchableOpacity>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    serviceRail: { width: 34, gap: 16, alignItems: "flex-start" },
    serviceNumber: {
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
      color: nwcColors.muted,
    },
    serviceCard: {
      paddingVertical: 24,
      borderBottomWidth: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 18,
      minHeight: 152,
      borderWidth: 0,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.background,
      borderRadius: 0,
      padding: 0,
      overflow: "hidden",
      justifyContent: "flex-start",
    },
    serviceCardInactive: { opacity: 0.76 },
    serviceIcon: {
      height: 40,
      width: 40,
      borderRadius: 14,
      backgroundColor: nwcColors.surfaceRaised,
      alignItems: "center",
      justifyContent: "center",
    },
    serviceIconPrimary: { backgroundColor: nwcColors.primary },
    serviceCopy: {
      minWidth: 0,
      paddingRight: 0,
      flex: 1,
      gap: 8,
      maxWidth: "100%",
    },
    serviceTitle: {
      letterSpacing: -0.7,
      color: nwcColors.foreground,
      fontSize: 22,
      lineHeight: 29,
      fontFamily: "Poppins_600SemiBold",
    },
    serviceDetail: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 20,
      fontFamily: "Poppins_500Medium",
    },
    serviceArtwork: {
      opacity: 0.9,
      position: "relative",
      right: 0,
      bottom: 0,
      width: 64,
      height: 58,
    },
    localArtwork: { right: 0, bottom: 0, width: 64, height: 58 },
    serviceEnd: {
      position: "absolute",
      right: 0,
      top: 22,
      alignItems: "flex-end",
      justifyContent: "center",
    },
    nextLabel: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_600SemiBold",
    },
    shipmentButton: { position: "relative", paddingBottom: 8 },
    shipmentButtonPressed: { opacity: 0.92, transform: [{ scale: 0.985 }] },
    shipmentCard: {
      overflow: "hidden",
      gap: 16,
      padding: 18,
      borderRadius: 27,
    },
    airCard: { backgroundColor: nwcColors.primary },
    seaCard: { backgroundColor: nwcColors.brandNavy },
    cardHalo: {
      position: "absolute",
      right: -40,
      bottom: -45,
      width: 146,
      height: 146,
      borderRadius: 73,
      borderWidth: 18,
    },
    airHalo: { borderColor: "rgba(13,13,13,0.14)" },
    seaHalo: { borderColor: "rgba(255,200,61,0.3)" },
    cardLayer: {
      position: "absolute",
      height: 11,
      borderBottomLeftRadius: 17,
      borderBottomRightRadius: 17,
      left: 24,
      right: 24,
      bottom: 4,
      zIndex: -1,
    },
    cardLayerBack: { left: 41, right: 41, bottom: 0 },
    cardLayerLight: { backgroundColor: nwcColors.tintE8B72B },
    cardLayerBackLight: { backgroundColor: nwcColors.tintC99012 },
    cardLayerDark: { backgroundColor: nwcColors.tint0A4165 },
    cardLayerBackDark: { backgroundColor: nwcColors.primary },
    shipmentHeader: {
      flexWrap: "wrap",
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 12,
      alignItems: "flex-start",
    },
    serviceTag: {
      minHeight: 27,
      alignSelf: "flex-start",
      borderRadius: 9,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 8,
    },
    serviceTagDark: {
      backgroundColor: "rgba(255,255,255,0.1)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.16)",
    },
    serviceTagLight: {
      backgroundColor: "rgba(255,255,255,0.48)",
      borderWidth: 1,
      borderColor: "rgba(13,13,13,0.13)",
    },
    serviceTagText: {
      flexShrink: 1,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_800ExtraBold",
    },
    statusChip: {
      minHeight: 27,
      alignSelf: "flex-start",
      borderRadius: 9,
      paddingHorizontal: 8,
      gap: 5,
      flexDirection: "row",
      alignItems: "center",
    },
    statusChipDark: { backgroundColor: nwcColors.primary },
    statusChipLight: { backgroundColor: nwcColors.primaryInk },
    statusText: {
      flexShrink: 1,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_800ExtraBold",
    },
    shipmentLead: { gap: 2 },
    shipmentReference: {
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_800ExtraBold",
      letterSpacing: 0.65,
    },
    shipmentTitle: {
      fontSize: 19,
      lineHeight: 25,
      fontFamily: "Poppins_800ExtraBold",
    },
    shipmentRoute: {
      flexDirection: "row",
      alignItems: "flex-end",
      gap: 8,
      borderTopWidth: 1,
      paddingTop: 14,
    },
    endpoint: { flex: 1, minWidth: 0, gap: 2 },
    destinationEndpoint: { alignItems: "flex-end" },
    endpointLabel: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_800ExtraBold",
      letterSpacing: 0.6,
      textTransform: "uppercase",
    },
    endpointText: {
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_700Bold",
    },
    routeConnector: {
      width: 48,
      height: 23,
      paddingBottom: 3,
      flexDirection: "row",
      alignItems: "center",
    },
    routeStart: { width: 7, height: 7, borderRadius: 4 },
    routeLine: { flex: 1, height: 1.5 },
    routeEnd: { width: 8, height: 8, borderRadius: 2, borderWidth: 1.5 },
    routeEndDark: {
      backgroundColor: nwcColors.brandNavy,
      borderColor: nwcColors.primary,
    },
    routeEndLight: {
      backgroundColor: nwcColors.primary,
      borderColor: nwcColors.primaryInk,
    },
    shipmentFooter: {
      borderTopWidth: 1,
      paddingTop: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    etaGroup: { flex: 1, gap: 1 },
    etaLabel: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_800ExtraBold",
      letterSpacing: 0.6,
      textTransform: "uppercase",
    },
    etaText: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_700Bold",
    },
    openControl: {
      width: 34,
      height: 34,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    openControlDark: { backgroundColor: nwcColors.primary },
    openControlLight: { backgroundColor: "rgba(255,255,255,0.56)" },
    actionCard: {
      minHeight: 44,
      backgroundColor: nwcColors.surfaceAccent,
      borderWidth: 1,
      borderColor: nwcColors.border,
      borderRadius: 18,
      padding: 15,
      gap: 12,
      flexDirection: "row",
      alignItems: "center",
    },
    actionIcon: {
      width: 40,
      height: 40,
      borderRadius: 14,
      backgroundColor: nwcColors.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },
    actionCopy: { minHeight: 44, flex: 1, gap: 2 },
    actionTitle: {
      minHeight: 44,
      color: nwcColors.foreground,
      fontSize: 14,
      lineHeight: 19,
      fontFamily: "Poppins_600SemiBold",
    },
    actionDetail: {
      minHeight: 44,
      color: nwcColors.warning,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_700Bold",
    },
  });
