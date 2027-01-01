import { buttonRadius, minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { ListSkeleton } from "@/src/shared/ui/skeleton";
import { useMobileInputStyles } from "@/src/features/forms/mobile-input";
import { useMemo, useState } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router, type Href } from "expo-router";
import { ShipmentCard } from "@/src/features/booking/components/cargo-cards";
import { useFloatingNavigationClearance } from "@/src/shared/ui/navigation/use-floating-navigation-clearance";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { IconButton, Screen } from "@/src/shared/ui/nwc-ui";
import { DeskHeading } from "@/src/shared/ui/desk-heading";
import { customerSafeMessageFor } from "@/src/infrastructure/api/errors";
import { toUiShipments } from "@/src/features/tracking/shipment-ui-mapper";
import { shipmentDestination } from "@/src/features/tracking/shipment-navigation";

import { useCustomerShipments } from "@/src/features/tracking/hooks/use-customer-shipments";

export default function ShipmentsScreen() {
  const mobileInputStyles = useMobileInputStyles();

  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const floatingNavigationClearance = useFloatingNavigationClearance();
  const customerShipments = useCustomerShipments();
  const [filter, setFilter] = useState<"all" | "active" | "delivered">("all");
  const [query, setQuery] = useState("");
  const shipments = useMemo(
    () => toUiShipments(customerShipments.shipments),
    [customerShipments.shipments],
  );
  const displayedShipments = useMemo(
    () =>
      shipments.filter((shipment) => {
        const matchesFilter =
          filter === "all" ||
          (filter === "active"
            ? shipment.status !== "delivered"
            : shipment.status === "delivered");
        const searchable =
          `${shipment.reference} ${shipment.title} ${shipment.pickup.area} ${shipment.destination.area} ${shipment.destination.city}`.toLowerCase();
        return matchesFilter && searchable.includes(query.trim().toLowerCase());
      }),
    [filter, query, shipments],
  );
  const resetFilters = () => {
    setFilter("all");
    setQuery("");
  };
  const stateMessage = customerShipments.isStale
    ? customerShipments.errorMessage
    : customerShipments.status === "error"
      ? customerSafeMessageFor(customerShipments.errorMessage)
      : "";
  return (
    <Screen>
      <View style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <DeskHeading
              eyebrow="YOUR ACTIVITY / 02"
              title="Shipments"
              detail="Every package, one calm view."
            />
          </View>
          <View style={styles.headerActions}>
            <IconButton
              label="Track by code"
              icon="barcode-scan"
              onPress={() => router.push("/tracking/scan" as Href)}
            />
            <IconButton
              label="Send a package"
              icon="plus"
              onPress={() => router.push("/send" as Href)}
            />
          </View>
        </View>
        <FlatList
          refreshing={false}
          onRefresh={() => void customerShipments.refresh()}
          data={displayedShipments}
          keyExtractor={(shipment) => shipment.id}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: floatingNavigationClearance },
          ]}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <ShipmentCard
              shipment={item}
              onPress={() => router.push(shipmentDestination(item) as Href)}
            />
          )}
          ListHeaderComponent={
            <View style={styles.listHeader}>
              {stateMessage ? (
                <View style={styles.stateBanner}>
                  <Text style={styles.stateBannerText}>{stateMessage}</Text>
                </View>
              ) : null}
              <View style={[styles.searchFrame, mobileInputStyles.frame]}>
                <AppIcon name="magnify" size={21} color={nwcColors.muted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search tracking number or destination"
                  placeholderTextColor={nwcColors.tint91A0AE}
                  style={[styles.searchInput, mobileInputStyles.text]}
                  returnKeyType="search"
                  accessibilityLabel="Search shipments"
                />
              </View>
              <View accessibilityRole="tablist" style={styles.filterRail}>
                {(["all", "active", "delivered"] as const).map((option) => (
                  <TouchableOpacity
                    key={option}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: filter === option }}
                    accessibilityLabel={`Show ${option} shipments`}
                    onPress={() => setFilter(option)}
                    style={[
                      [
                        styles.filterChip,
                        filter === option && styles.filterChipSelected,
                      ],
                      minimumTouchTarget,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        filter === option && styles.filterTextSelected,
                      ]}
                    >
                      {option === "all"
                        ? "All"
                        : option === "active"
                          ? "Active"
                          : "Delivered"}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.listCaption}>
                <Text style={styles.listCaptionText}>
                  {displayedShipments.length === 1
                    ? "1 shipment"
                    : `${displayedShipments.length} shipments`}
                </Text>
                {filter !== "all" || query ? (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Clear shipment search and filters"
                    onPress={resetFilters}
                    style={[styles.resetButton, minimumTouchTarget]}
                  >
                    <AppIcon
                      name="refresh"
                      size={18}
                      color={nwcColors.foreground}
                    />
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          }
          ListEmptyComponent={
            customerShipments.status === "loading" ? (
              <ListSkeleton kind="shipment" />
            ) : (
              <View style={styles.emptyState}>
                <View style={styles.emptyIcon}>
                  <AppIcon
                    name="package-variant-closed-remove"
                    size={26}
                    color={nwcColors.info}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {customerShipments.status === "empty"
                    ? "No shipments yet"
                    : "No shipments match this search"}
                </Text>
                <Text style={styles.emptyDetail}>
                  {customerShipments.status === "empty"
                    ? "When you book or receive cargo, it will appear here."
                    : "Try a tracking number, destination, or another shipment filter."}
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Reset shipment search and filters"
                  onPress={
                    customerShipments.status === "error"
                      ? customerShipments.refresh
                      : resetFilters
                  }
                  style={[styles.emptyReset, minimumTouchTarget]}
                >
                  <Text style={styles.emptyResetText}>
                    {customerShipments.status === "error"
                      ? "Try again"
                      : "Clear search"}
                  </Text>
                </TouchableOpacity>
              </View>
            )
          }
        />
      </View>
    </Screen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: nwcColors.background,
      paddingHorizontal: 20,
      paddingTop: 20,
    },
    header: {
      paddingBottom: 22,
      borderBottomWidth: 1,
      borderBottomColor: nwcColors.border,
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 12,
    },
    headerActions: { flexDirection: "row", gap: 7 },
    headerCopy: { flex: 1, gap: 4 },
    title: {
      color: nwcColors.foreground,
      fontSize: 42,
      lineHeight: 50,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: -1.6,
    },
    description: {
      color: nwcColors.muted,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: "Poppins_500Medium",
    },
    list: { paddingTop: 18, gap: 12 },
    listHeader: { gap: 12, marginBottom: 6 },
    stateBanner: {
      minHeight: 38,
      borderRadius: 13,
      paddingHorizontal: 12,
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceNavyTint,
    },
    stateBannerText: {
      color: nwcColors.info,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_700Bold",
    },
    searchFrame: {
      minHeight: 54,
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      paddingHorizontal: 14,
      borderWidth: 1,
      borderColor: nwcColors.border,
      borderRadius: 8,
      backgroundColor: nwcColors.surfaceRaised,
    },
    searchInput: {
      flex: 1,
      minHeight: 52,
      paddingVertical: 0,
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    filterRail: {
      borderBottomWidth: 1,
      borderBottomColor: nwcColors.border,
      width: "100%",
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: nwcColors.background,
      padding: 0,
      borderRadius: 0,
    },
    filterChip: {
      backgroundColor: nwcColors.background,
      borderBottomWidth: 3,
      borderBottomColor: nwcColors.background,
      flex: 1,
      minHeight: 44,
      paddingVertical: 10,
      paddingHorizontal: 18,
      justifyContent: "center",
      alignItems: "center",
      borderRadius: 0,
    },
    filterChipSelected: {
      borderBottomColor: nwcColors.primary,
      minHeight: 44,
      backgroundColor: nwcColors.background,
    },
    filterText: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 20,
      fontFamily: "Poppins_700Bold",
    },
    filterTextSelected: { color: nwcColors.foreground },
    resetButton: {
      width: 44,
      minHeight: 44,
      marginLeft: "auto",
      borderRadius: buttonRadius,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    listCaption: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 2,
      marginTop: 1,
    },
    listCaptionText: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: "Poppins_700Bold",
    },
    emptyState: {
      alignItems: "center",
      paddingTop: 28,
      paddingHorizontal: 28,
      gap: 8,
    },
    emptyIcon: {
      height: 58,
      width: 58,
      borderRadius: 20,
      backgroundColor: nwcColors.surfaceRaised,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyTitle: {
      color: nwcColors.foreground,
      fontSize: 17,
      lineHeight: 23,
      fontFamily: "Poppins_600SemiBold",
      textAlign: "center",
      marginTop: 4,
    },
    emptyDetail: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "Poppins_500Medium",
      textAlign: "center",
    },
    emptyReset: {
      minHeight: 40,
      paddingHorizontal: 14,
      borderRadius: buttonRadius,
      backgroundColor: nwcColors.primary,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 4,
    },
    emptyResetText: {
      color: nwcColors.primaryInk,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
  });
