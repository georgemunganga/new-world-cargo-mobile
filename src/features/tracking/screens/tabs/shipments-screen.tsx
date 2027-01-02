import { useCustomerQuery } from "@/src/features/data/use-customer-query";
import { readOrderPages } from "@/src/infrastructure/laravel/current-orders";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { useIsFocused } from "@react-navigation/native";
import { filterHistory, shipmentHistory } from "../../shipment-history";
import { buttonRadius, minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { ListSkeleton } from "@/src/shared/ui/skeleton";
import { useMobileInputStyles } from "@/src/features/forms/mobile-input";
import { useMemo, useState } from "react";
import { FlatList, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "@/src/shared/ui/typography";
import { router, type Href } from "expo-router";
import { ShipmentCard } from "@/src/features/booking/components/cargo-cards";
import { useFloatingNavigationClearance } from "@/src/shared/ui/navigation/use-floating-navigation-clearance";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { IconButton, Screen } from "@/src/shared/ui/nwc-ui";
function useHistoryPages(source: "bookings" | "shipments") {
  const { customer } = useCustomerAuth();
  const focused = useIsFocused();
  return useCustomerQuery({
    queryKey: [source, "history", customer?.id],
    queryFn: ({ signal }) => readOrderPages("/api/v1/" + source, signal),
    enabled: focused,
    staleTime: 10000,
  });
}

export default function ShipmentsScreen() {
  const mobileInputStyles = useMobileInputStyles();

  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const floatingNavigationClearance = useFloatingNavigationClearance();
  const requests = useHistoryPages("bookings");
  const confirmed = useHistoryPages("shipments");
  const loading = [requests, confirmed].some(
    (source) => source.status === "loading",
  );
  const failed = [requests, confirmed].some(
    (source) => source.status === "error" || source.isStale,
  );
  const refresh = () => {
    void requests.refresh();
    void confirmed.refresh();
  };
  const [filter, setFilter] = useState<"all" | "active" | "delivered">("all");
  const [query, setQuery] = useState("");
  const shipments = useMemo(
    () => shipmentHistory(requests.data ?? [], confirmed.data ?? []),
    [requests.data, confirmed.data],
  );
  const displayedShipments = useMemo(
    () => filterHistory(shipments, filter, query),
    [shipments, filter, query],
  );
  const empty = !shipments.length;
  const filtered = filter !== "all" || !!query.trim();
  const resetFilters = () => {
    setFilter("all");
    setQuery("");
  };
  const stateMessage =
    failed && !empty ? "Some orders may be missing. Pull down to refresh." : "";
  return (
    <Screen>
      <View style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text accessibilityRole="header" style={styles.title}>
              Shipments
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
          refreshing={requests.isRefetching || confirmed.isRefetching}
          onRefresh={refresh}
          data={displayedShipments}
          keyExtractor={(item) => item.shipment.id}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: floatingNavigationClearance },
          ]}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <ShipmentCard
              shipment={item.shipment}
              category={item.category}
              onPress={() => router.push(item.path as Href)}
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
                  placeholder="Search by code, service or destination"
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
              {!loading && !empty && (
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
            loading ? (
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
                  {failed
                    ? "Could not load shipments"
                    : empty
                      ? "No shipments yet"
                      : "No shipments match this search"}
                </Text>
                <Text style={styles.emptyDetail}>
                  {failed
                    ? "Try again when your connection is stable."
                    : empty
                      ? "When you book or receive cargo, it will appear here."
                      : "Try a different code, service or destination."}
                </Text>
                {(filtered || failed) && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={
                      failed ? "Try again" : "Reset shipment search and filters"
                    }
                    onPress={failed ? refresh : resetFilters}
                    style={[styles.emptyReset, minimumTouchTarget]}
                  >
                    <Text style={styles.emptyResetText}>
                      {failed ? "Try again" : "Clear filters"}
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
    title: {
      fontFamily: "Poppins_800ExtraBold",
      fontSize: 24,
      lineHeight: 34,
      color: nwcColors.foreground,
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
      flex: 1,
      minHeight: 44,
      paddingHorizontal: 12,
      justifyContent: "center",
      alignItems: "center",
      borderRadius: 14,
    },
    filterChipSelected: { backgroundColor: nwcColors.primary },
    filterText: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: "Poppins_700Bold",
    },
    filterTextSelected: { color: nwcColors.primaryInk },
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
