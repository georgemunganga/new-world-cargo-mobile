import { useCustomerQuery } from "@/src/features/data/use-customer-query";
import { bookingReviewQuery } from "@/src/infrastructure/laravel/pending-bookings";
import { buttonRadius, minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { ListSkeleton } from "@/src/shared/ui/skeleton";
import { useMobileInputStyles } from "@/src/features/forms/mobile-input";
import { useMemo, useState } from "react";
import {
  FlatList,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Text, TextInput } from "@/src/shared/ui/typography";
import { router, type Href } from "expo-router";
import { ShipmentCard } from "@/src/features/booking/components/cargo-cards";
import { useFloatingNavigationClearance } from "@/src/shared/ui/navigation/use-floating-navigation-clearance";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { IconButton, Screen } from "@/src/shared/ui/nwc-ui";
import { customerSafeMessageFor } from "@/src/infrastructure/api/errors";
import { toUiShipments } from "@/src/features/tracking/shipment-ui-mapper";
import {
  shipmentDestination,
  isActiveShipment,
} from "@/src/features/tracking/shipment-navigation";

import { useCustomerShipments } from "@/src/features/tracking/hooks/use-customer-shipments";

export default function ShipmentsScreen() {
  const mobileInputStyles = useMobileInputStyles();

  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const floatingNavigationClearance = useFloatingNavigationClearance();
  const requests = useCustomerQuery(bookingReviewQuery);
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
            ? isActiveShipment(shipment)
            : shipment.status === "delivered");
        const searchable =
          `${shipment.reference} ${shipment.title} ${shipment.pickup.area} ${shipment.destination.area} ${shipment.destination.city}`.toLowerCase();
        return matchesFilter && searchable.includes(query.trim().toLowerCase());
      }),
    [filter, query, shipments],
  );
  const matchingRequests =
    filter === "delivered"
      ? []
      : (requests.data ?? []).filter((item) =>
          (item.reference + " " + item.packageName)
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
        );
  const filtered = filter !== "all" || !!query.trim();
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
            <Text style={styles.eyebrow}>Your cargo</Text>
            <Text accessibilityRole="header" style={styles.title}>
              Shipments
            </Text>
            <Text style={styles.description}>
              Bookings and delivery history
            </Text>
          </View>
          <View style={styles.headerActions}>
            <IconButton
              label="Track by code"
              icon="qrcode-scan"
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
          keyboardShouldPersistTaps="handled"
          refreshing={customerShipments.isRefetching}
          onRefresh={() => {
            void customerShipments.refresh();
            void requests.refresh();
          }}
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
              <View style={[mobileInputStyles.frame, styles.searchFrame]}>
                <AppIcon name="magnify" size={21} color={nwcColors.muted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search tracking number or destination"
                  placeholderTextColor={nwcColors.tint91A0AE}
                  style={[mobileInputStyles.text, styles.searchInput]}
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
              {matchingRequests.length > 0 && (
                <View style={{ gap: 6 }}>
                  <Text style={styles.listCaptionText}>Booking requests</Text>
                  {matchingRequests.map((item) => (
                    <TouchableOpacity
                      key={item.bookingId}
                      accessibilityRole="button"
                      style={[
                        minimumTouchTarget,
                        {
                          paddingVertical: 10,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 10,
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderColor: nwcColors.border,
                        },
                      ]}
                      onPress={() =>
                        router.push(
                          ((item.local
                            ? "/tracking/booking-"
                            : "/shipments/booking-") + item.bookingId) as Href,
                        )
                      }
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            color: nwcColors.foreground,
                            fontFamily: "Poppins_600SemiBold",
                          }}
                        >
                          {item.packageName || item.reference}
                        </Text>
                        <Text style={{ color: nwcColors.muted, fontSize: 12 }}>
                          {item.reference}
                          {item.submittedAt &&
                          Number.isFinite(Date.parse(item.submittedAt))
                            ? "  /  " +
                              new Date(item.submittedAt).toLocaleDateString()
                            : ""}
                        </Text>
                      </View>
                      <AppIcon
                        name="chevron-right"
                        size={19}
                        color={nwcColors.muted}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              {requests.isError && (
                <Text style={styles.stateBannerText}>
                  Pull down to retry loading booking requests.
                </Text>
              )}
              {customerShipments.status !== "loading" &&
                customerShipments.status !== "error" && (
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
                          color={nwcColors.primaryInk}
                        />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                )}
            </View>
          }
          ListEmptyComponent={
            matchingRequests.length &&
            customerShipments.status !==
              "error" ? null : customerShipments.status === "loading" ? (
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
                  {customerShipments.status === "error"
                    ? "Could not load shipments"
                    : customerShipments.status === "empty"
                      ? "No shipments yet"
                      : "No shipments match this search"}
                </Text>
                <Text style={styles.emptyDetail}>
                  {customerShipments.status === "error"
                    ? "Try again when your connection is stable."
                    : customerShipments.status === "empty"
                      ? "When you book or receive cargo, it will appear here."
                      : "Try a tracking number, destination, or another shipment filter."}
                </Text>
                {(filtered || customerShipments.status === "error") && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={
                      customerShipments.status === "error"
                        ? "Try again"
                        : "Reset shipment search and filters"
                    }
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
                )}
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
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 12,
    },
    headerActions: { flexDirection: "row", gap: 7 },
    headerCopy: { flex: 1, gap: 2 },
    eyebrow: {
      color: nwcColors.info,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: "Poppins_800ExtraBold",
      letterSpacing: 0.6,
      textTransform: "uppercase",
      marginBottom: 2,
    },
    title: {
      fontFamily: "Poppins_800ExtraBold",
      fontSize: 19,
      lineHeight: 25,
      color: nwcColors.foreground,
    },
    description: {
      color: nwcColors.muted,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: "Poppins_500Medium",
      marginTop: 1,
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
      borderRadius: buttonRadius,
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
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 6,
      backgroundColor: nwcColors.surfaceRaised,
      padding: 4,
      borderRadius: 18,
    },
    filterChip: {
      minHeight: 44,
      paddingHorizontal: 12,
      justifyContent: "center",
      alignItems: "center",
      borderRadius: 14,
    },
    filterChipSelected: { backgroundColor: nwcColors.surface },
    filterText: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: "Poppins_700Bold",
    },
    filterTextSelected: { color: nwcColors.foreground },
    resetButton: {
      width: 44,
      minHeight: 44,
      marginLeft: "auto",
      borderRadius: 14,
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
      fontFamily: "Poppins_800ExtraBold",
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
