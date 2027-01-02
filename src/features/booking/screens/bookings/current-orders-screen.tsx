import { useState } from "react";
import { FlatList, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router, type Href } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { useCustomerQuery } from "@/src/features/data/use-customer-query";
import { useCurrentOrders } from "../../hooks/use-current-orders";
import { customerDashboardQuery } from "@/src/infrastructure/laravel/customer-dashboard";
import { currentStage } from "@/src/domain/tracking/delivery-stages";
import { IconButton, Screen, PrimaryButton } from "@/src/shared/ui/nwc-ui";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { ListSkeleton } from "@/src/shared/ui/skeleton";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { statusPresentation } from "@/src/features/tracking/shipment-status-presentation";
import { localStopLabel } from "../../local-stop-label";

export function CurrentOrdersScreen() {
  const colors = useNwcColors();
  const focused = useIsFocused();
  const { customer } = useCustomerAuth();
  const orders = useCurrentOrders();
  const dashboard = useCustomerQuery({
    ...customerDashboardQuery(customer?.id),
    enabled: focused && !!customer,
    refetchInterval: focused ? 15000 : false,
  });
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([orders.refresh(), dashboard.refresh()]);
    } finally {
      setRefreshing(false);
    }
  };
  const stages =
    orders.isStale || dashboard.isStale ? undefined : dashboard.data?.stages;
  const heading = {
    color: colors.foreground,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 16,
  };
  const detail = {
    color: colors.muted,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 20,
  };
  return (
    <Screen>
      <View
        style={{
          paddingHorizontal: 16,
          paddingVertical: 12,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        }}
      >
        <IconButton
          icon="arrow-left"
          label="Go back"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/" as Href)
          }
        />
        <Text
          accessibilityRole="header"
          style={{ ...heading, fontSize: 22, flex: 1 }}
        >
          Current orders
        </Text>
      </View>
      <FlatList
        data={orders.data ?? []}
        keyExtractor={(item) => item.id}
        refreshing={refreshing}
        onRefresh={() => void refresh()}
        contentContainerStyle={{
          paddingHorizontal: 22,
          paddingBottom: 32,
          flexGrow: 1,
        }}
        ListHeaderComponent={
          orders.isStale ? (
            <Text accessibilityRole="alert" style={detail}>
              Showing saved information. Pull down to retry.
            </Text>
          ) : null
        }
        ListEmptyComponent={
          orders.status === "loading" ? (
            <ListSkeleton count={3} />
          ) : (
            <View style={{ paddingVertical: 48, gap: 18 }}>
              <Text style={heading}>
                {orders.status === "error"
                  ? "Could not load orders"
                  : "No open orders"}
              </Text>
              {orders.status === "error" ? (
                <PrimaryButton
                  label="Try again"
                  onPress={() => void refresh()}
                />
              ) : (
                <PrimaryButton
                  label="Send cargo"
                  onPress={() => router.replace("/send" as Href)}
                />
              )}
            </View>
          )
        }
        renderItem={({ item }) => {
          const stage = currentStage(stages, item.id);
          const local = item.service === "local";
          const address = (stop: typeof item.origin) =>
            localStopLabel({
              label: stop.label,
              detail: stop.detail ?? stop.city,
            }) ||
            stop.area ||
            stop.city;
          const target =
            (local || !item.id.startsWith("booking-")
              ? "/tracking/"
              : "/shipments/") + item.id;
          return (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => router.push(target as Href)}
              style={{
                paddingVertical: 18,
                borderBottomWidth: 1,
                borderColor: colors.border,
                gap: 10,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 9 }}
              >
                <View
                  style={{
                    height: 10,
                    width: 10,
                    borderRadius: 5,
                    backgroundColor: colors.primary,
                  }}
                />
                <Text style={{ ...heading, flex: 1 }}>
                  {stage?.label ||
                    item.statusLabel ||
                    statusPresentation[item.status].label}
                </Text>
                <AppIcon name="chevron-right" size={21} color={colors.muted} />
              </View>
              <Text
                style={{ ...detail, color: colors.foreground }}
                numberOfLines={3}
              >
                {address(item.origin)} {"\u2192"} {address(item.destination)}
              </Text>
              <Text style={detail}>
                {item.code}
                {item.updatedAt && Number.isFinite(Date.parse(item.updatedAt))
                  ? "   /   " + new Date(item.updatedAt).toLocaleDateString()
                  : ""}
              </Text>
            </TouchableOpacity>
          );
        }}
      />
    </Screen>
  );
}
