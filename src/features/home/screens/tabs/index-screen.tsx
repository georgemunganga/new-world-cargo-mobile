import { useCustomerShipment } from "@/src/features/tracking/hooks/use-customer-shipment";
import { toUiShipment } from "@/src/features/tracking/shipment-ui-mapper";
import { currentStage } from "@/src/domain/tracking/delivery-stages";
import { statusPresentation } from "@/src/features/tracking/shipment-status-presentation";
import { DeliveryMessages } from "../../components/delivery-messages";
import { useIsFocused } from "@react-navigation/native";
import { ReceiptActions } from "../../components/receipt-actions";
import { MobileApiError } from "@/src/infrastructure/api/errors";
import { useState } from "react";
import { customerDashboardQuery } from "@/src/infrastructure/laravel/customer-dashboard";
import {
  bookingReviewQuery,
  requestedToday,
} from "@/src/infrastructure/laravel/pending-bookings";
import { recentShipments, accessDenied } from "../../recent-shipments";
import { customerQueries } from "@/src/features/data/customer-queries";
import { useCustomerQuery } from "@/src/features/data/use-customer-query";
import { buttonRadius, minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { ListSkeleton } from "@/src/shared/ui/skeleton";
import {
  ScrollView,
  useWindowDimensions,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, type Href } from "expo-router";
import { CustomerHomeHeader } from "@/src/features/home/components/customer-home-header";
import { DeliverySnapshot } from "@/src/features/home/components/delivery-snapshot";
import { HomeServiceTile } from "@/src/features/home/components/home-service-tile";
import { MyOrderRow } from "@/src/features/home/components/my-order-row";
import { useCustomerContentInsets } from "@/src/shared/ui/layout/customer-screen-layout";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { Card, Screen } from "@/src/shared/ui/nwc-ui";
import { toUiShipments } from "@/src/features/tracking/shipment-ui-mapper";
import {
  isActiveShipment,
  shipmentDestination,
} from "@/src/features/tracking/shipment-navigation";

import { useCustomerShipments } from "@/src/features/tracking/hooks/use-customer-shipments";
import { useStartBooking } from "@/src/features/booking/hooks/use-start-booking";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";

export default function HomeScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 350 || fontScale > 1.18;
  const focused = useIsFocused();
  const { customer } = useCustomerAuth();
  const startBooking = useStartBooking();
  const shipmentState = useCustomerShipments(focused ? 30000 : undefined);
  const profile = useCustomerQuery(customerQueries.profile);
  const alerts = useCustomerQuery(customerQueries.notifications);
  const invoices = useCustomerQuery(customerQueries.invoices);
  const bookings = useCustomerQuery({
    ...bookingReviewQuery,
    refetchInterval: focused ? 30000 : false,
  });
  const [expanded, expand] = useState(false);
  const requests = (bookings.data ?? []).filter((row) =>
    requestedToday(row.submittedAt),
  );
  const newest = requests.find((item) => item.local);
  const request = useCustomerShipment(
    newest ? "booking-" + newest.bookingId : undefined,
    { pollIntervalMs: focused ? 15000 : undefined },
  );
  const latest = request.shipment ? toUiShipment(request.shipment) : undefined;
  const pending = requests.filter((item) => !latest || item !== newest);
  const unpaid =
    invoices.data?.filter(
      (invoice) => invoice.status === "unpaid" || invoice.status === "overdue",
    ) ?? [];
  const dashboard = useCustomerQuery({
    ...customerDashboardQuery(customer?.id),
    refetchInterval: focused ? 15000 : false,
  });
  const totals = dashboard.data;
  const queries = [
    profile,
    alerts,
    shipmentState,
    invoices,
    bookings,
    dashboard,
  ];
  const offline = queries.some((q) => q.fetchStatus === "paused");
  const refreshing = queries.some((q) => q.isRefetching);
  const unavailable = queries.some((q) => q.isError);
  const refresh = () => {
    if (!refreshing) for (const query of queries) void query.refresh();
  };
  const name =
    profile.data?.id === customer?.id ? profile.data?.name : undefined;
  const contentInsets = useCustomerContentInsets({
    hasFloatingNavigation: true,
  });
  if (
    queries.some(
      (q) =>
        accessDenied(q.error) ||
        (q.error instanceof MobileApiError &&
          (q.error.options.status === 401 ||
            q.error.code === "UNAUTHENTICATED")),
    )
  ) {
    return (
      <Screen>
        <ScrollView contentContainerStyle={[styles.content, contentInsets]}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            {customer?.name || "Your account"}
          </Text>
          <Card style={styles.overview}>
            <Text style={styles.sectionTitle}>Limited account access</Text>
            <Text style={styles.stateDetail}>
              You’re signed in. This login doesn’t have full access to the cargo
              dashboard. Use an authorized customer account to view shipments.
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => router.push("/account" as Href)}
              style={[styles.sectionAction, minimumTouchTarget]}
            >
              <Text style={styles.sectionActionText}>Open account</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              disabled={refreshing}
              onPress={refresh}
              style={[styles.sectionAction, minimumTouchTarget]}
            >
              <Text style={styles.sectionActionText}>
                {refreshing ? "Checking…" : "Check access again"}
              </Text>
            </TouchableOpacity>
          </Card>
        </ScrollView>
      </Screen>
    );
  }
  const shipments = toUiShipments(shipmentState.shipments);
  const resolving =
    bookings.status === "loading" || (!!newest && request.status === "loading");
  const stages = dashboard.isStale ? undefined : totals?.stages;
  const current = (
    latest
      ? [latest, ...shipments.filter((s) => s.id !== latest.id)]
      : shipments
  ).filter(
    (item) =>
      isActiveShipment(item) &&
      (item.service !== "local" ||
        item.status !== "pending" ||
        item === latest ||
        !!currentStage(stages, item.id) ||
        requestedToday(item.updatedAt)),
  );
  const activeShipment =
    current.find((s) => currentStage(stages, s.id)) ??
    current.find((s) => s.service === "local") ??
    current[0];
  const activeStage = activeShipment && currentStage(stages, activeShipment.id);
  const summary = recentShipments(shipments);
  const orders = current.filter((item) => item !== activeShipment);
  return (
    <Screen>
      <View style={styles.page}>
        <ScrollView
          contentContainerStyle={[styles.content, contentInsets]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={nwcColors.info}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          <CustomerHomeHeader
            customerName={name || customer?.name}
            onTracking={() => router.push("/tracking" as Href)}
            onNotifications={() => router.push("/notifications" as Href)}
            onAccount={() => router.push("/account" as Href)}
          />
          {offline || unavailable ? (
            <Card style={styles.notice}>
              <Text accessibilityLiveRegion="polite" style={styles.stateDetail}>
                {offline
                  ? "You’re offline. Saved information may be out of date."
                  : "Some information could not be refreshed. Saved details may be out of date."}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                disabled={refreshing}
                onPress={refresh}
                style={[styles.sectionAction, minimumTouchTarget]}
              >
                <Text style={styles.sectionActionText}>Retry</Text>
              </TouchableOpacity>
            </Card>
          ) : null}
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Start a new cargo booking"
            accessibilityHint="Choose a delivery service and add your route"
            onPress={() => router.push("/send" as Href)}
            activeOpacity={0.78}
            style={styles.sendCard}
          >
            <View style={styles.sendIcon}>
              <AppIcon
                name="arrow-top-right"
                size={22}
                color={nwcColors.primaryInk}
              />
            </View>
            <View style={styles.sendCopy}>
              <Text style={styles.sendTitle}>Send cargo</Text>
              <Text style={styles.sendDetail}>
                Choose a service and set your route.
              </Text>
            </View>
            <View style={styles.sendArrow}>
              <AppIcon name="arrow-right" size={20} color={nwcColors.white} />
            </View>
          </TouchableOpacity>
          {resolving ? (
            <ListSkeleton count={1} />
          ) : activeShipment ? (
            <View style={styles.activeSection}>
              <View style={styles.sectionHeader}>
                <View style={styles.headingCopy}>
                  <Text style={styles.sectionEyebrow}>
                    {activeStage?.label ||
                      (activeShipment.statusLabel === "Awaiting review"
                        ? "Delivery requested"
                        : activeShipment.statusLabel) ||
                      statusPresentation[activeShipment.status].label}
                  </Text>
                  <Text style={styles.sectionTitle}>
                    {activeShipment.service === "local"
                      ? "Current delivery"
                      : "Track your shipment"}
                  </Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="View active shipment"
                  onPress={() =>
                    router.push(shipmentDestination(activeShipment) as Href)
                  }
                  style={[styles.sectionAction, minimumTouchTarget]}
                >
                  <Text style={styles.sectionActionText}>Open</Text>
                  <AppIcon
                    name="chevron-right"
                    size={18}
                    color={nwcColors.info}
                  />
                </TouchableOpacity>
              </View>
              <DeliverySnapshot
                shipment={activeShipment}
                onPress={() =>
                  router.push(shipmentDestination(activeShipment) as Href)
                }
              />
            </View>
          ) : null}
          {!resolving && pending.length > 0 && (
            <View style={styles.activeSection}>
              <Text style={styles.sectionTitle}>Current requests</Text>
              <Card style={styles.overview}>
                {pending.slice(0, expanded ? pending.length : 2).map((item) => (
                  <TouchableOpacity
                    key={item.bookingId}
                    style={minimumTouchTarget}
                    accessibilityRole="button"
                    onPress={() =>
                      router.push(
                        ((item.local
                          ? "/tracking/booking-"
                          : "/shipments/booking-") + item.bookingId) as Href,
                      )
                    }
                  >
                    <Text style={styles.sectionActionText}>
                      {item.packageName}
                    </Text>
                    <Text style={styles.stateDetail}>
                      {item.reference} · Requested
                    </Text>
                  </TouchableOpacity>
                ))}
                {pending.length > 2 && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                    style={[styles.sectionAction, minimumTouchTarget]}
                    onPress={() => expand(!expanded)}
                  >
                    <Text style={styles.sectionActionText}>
                      {expanded ? "Show less" : "Show more requests"}
                    </Text>
                  </TouchableOpacity>
                )}
              </Card>
            </View>
          )}
          {bookings.isError && (
            <Text style={styles.stateDetail}>
              Booking requests are unavailable.
            </Text>
          )}
          <View style={styles.servicesSection}>
            <View style={styles.sectionHeader}>
              <View style={styles.headingCopy}>
                <Text style={styles.sectionEyebrow}>Book a service</Text>
                <Text style={styles.sectionTitle}>Where are you sending?</Text>
              </View>
            </View>
            <View style={[styles.serviceRow, stacked && styles.stacked]}>
              <HomeServiceTile
                stacked={stacked}
                title="International Imports"
                subtitle="From any country"
                icon="ferry"
                image={require("@/assets/images/services/cargo-parcel-transparent.png")}
                variant="compact"
                onPress={() => void startBooking("import")}
              />
              <HomeServiceTile
                stacked={stacked}
                title="City-to-City"
                subtitle="Between cities"
                icon="truck-outline"
                image={require("@/assets/images/services/new-world-truck.png")}
                variant="compact"
                onPress={() => void startBooking("intercity")}
              />
            </View>
            <View style={[styles.serviceRow, stacked && styles.stacked]}>
              <HomeServiceTile
                stacked={stacked}
                title="Local Delivery"
                subtitle="Within your city"
                capacity="< 100 kg"
                icon="moped-outline"
                image={require("@/assets/images/services/new-world-scooter.png")}
                variant="wide"
                onPress={() => void startBooking("local")}
              />
              <HomeServiceTile
                stacked={stacked}
                title="Custom Request"
                icon="arrow-top-right"
                variant="custom"
                onPress={() => void startBooking("custom")}
              />
            </View>
          </View>
          {!resolving && !!orders.length && (
            <View style={styles.ordersSection}>
              <View style={styles.sectionHeader}>
                <View style={styles.headingCopy}>
                  <Text style={styles.sectionEyebrow}>In progress</Text>
                  <Text style={styles.sectionTitle}>
                    Other active shipments
                  </Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="View all shipments"
                  onPress={() => router.push("/shipments" as Href)}
                  style={[styles.sectionAction, minimumTouchTarget]}
                >
                  <Text style={styles.sectionActionText}>View all</Text>
                  <AppIcon
                    name="chevron-right"
                    size={18}
                    color={nwcColors.info}
                  />
                </TouchableOpacity>
              </View>
              {orders.length ? (
                <View style={styles.ordersList}>
                  {orders.map((shipment) => (
                    <MyOrderRow
                      key={shipment.id}
                      shipment={shipment}
                      onPress={() =>
                        router.push(shipmentDestination(shipment) as Href)
                      }
                    />
                  ))}
                </View>
              ) : (
                <HomeStateCard
                  status={shipmentState.status}
                  message={shipmentState.errorMessage}
                  onRetry={shipmentState.refresh}
                  compact
                />
              )}
            </View>
          )}
          {totals || summary.recent > 0 ? (
            <Card style={styles.overview}>
              <Text style={styles.sectionEyebrow}>
                {totals ? "Shipment totals" : "Recent shipments"}
              </Text>
              <View style={styles.metrics}>
                {(totals
                  ? [
                      ["All", totals.shipments],
                      ["Awaiting receipt", totals.awaiting],
                      ["Delivered", totals.delivered],
                    ]
                  : [
                      ["Recent", summary.recent],
                      ["Active", summary.active],
                      ["Delivered", summary.delivered],
                    ]
                ).map(([label, value]) => (
                  <View
                    key={label}
                    accessible
                    accessibilityLabel={label + ", " + value}
                    style={styles.metric}
                  >
                    <Text style={styles.sectionTitle}>{value}</Text>
                    <Text style={styles.stateDetail}>{label}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.stateDetail}>
                Updated{" "}
                {new Date(
                  totals
                    ? dashboard.dataUpdatedAt
                    : shipmentState.dataUpdatedAt,
                ).toLocaleString()}
              </Text>
            </Card>
          ) : null}
          {totals && customer && !offline && !dashboard.isError ? (
            <ReceiptActions
              key={customer.id}
              account={String(customer.id)}
              items={totals.receipts}
            />
          ) : null}
          {focused && totals && customer && !offline && !dashboard.isError && (
            <DeliveryMessages key={customer.id} />
          )}
          <Card style={styles.overview}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => router.push("/bills" as Href)}
              style={[styles.sectionHeader, minimumTouchTarget]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionActionText}>
                  Outstanding payments
                </Text>
                <Text style={styles.stateDetail}>
                  {totals
                    ? totals.unpaidInvoices
                      ? totals.unpaidInvoices + " unpaid invoices"
                      : "No unpaid invoices"
                    : invoices.status === "loading"
                      ? "Checking invoices…"
                      : invoices.isError
                        ? "Invoice summary unavailable"
                        : unpaid.length
                          ? unpaid.length +
                            " unpaid or overdue in recent invoices"
                          : "No unpaid invoices in recent activity"}
                </Text>
              </View>
              <AppIcon name="chevron-right" size={18} color={nwcColors.info} />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => router.push("/support" as Href)}
              style={[styles.sectionHeader, minimumTouchTarget]}
            >
              <Text style={styles.sectionActionText}>Contact support</Text>
              <AppIcon name="chevron-right" size={18} color={nwcColors.info} />
            </TouchableOpacity>
          </Card>
        </ScrollView>
      </View>
    </Screen>
  );
}

function HomeStateCard({
  status,
  message,
  compact = false,
  onRetry,
}: {
  status: "idle" | "loading" | "success" | "empty" | "error";
  message?: string;
  compact?: boolean;
  onRetry: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const isError = status === "error";
  if (status === "idle" || status === "loading")
    return <ListSkeleton count={2} />;
  const title = isError ? "Shipments could not load" : "No shipments yet";
  const detail = isError
    ? message || "Try again when your connection is stable."
    : "When you book or receive cargo, it will appear here.";
  return (
    <Card style={[styles.stateCard, compact && styles.stateCardCompact]}>
      <View style={styles.stateIcon}>
        <AppIcon
          name={
            isError
              ? "alert-circle-outline"
              : status === "empty"
                ? "package-variant"
                : "progress-clock"
          }
          size={22}
          color={nwcColors.primaryInk}
        />
      </View>
      <View style={styles.stateCopy}>
        <Text style={styles.stateTitle}>{title}</Text>
        <Text style={styles.stateDetail}>{detail}</Text>
      </View>
      {isError ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Try loading shipments again"
          onPress={onRetry}
          style={[styles.retryButton, minimumTouchTarget]}
        >
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      ) : null}
    </Card>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: nwcColors.background },
    content: { gap: 24 },
    overview: { gap: 10 },
    notice: { gap: 4, alignItems: "flex-start" },
    metrics: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    metric: { flex: 1, minWidth: 78 },
    activeSection: { gap: 10 },
    servicesSection: { gap: 10 },
    headingCopy: { flex: 1 },
    sendCard: {
      minHeight: 96,
      borderRadius: 25,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
      backgroundColor: nwcColors.brandNavy,
    },
    sendIcon: {
      width: 45,
      height: 45,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    sendCopy: { flex: 1, gap: 2 },
    sendTitle: {
      color: nwcColors.white,
      fontSize: 18,
      lineHeight: 24,
      fontFamily: "Poppins_800ExtraBold",
    },
    sendDetail: {
      color: nwcColors.tintC9D7E1,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_500Medium",
    },
    sendArrow: {
      width: 38,
      height: 38,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.tint2B4A60,
    },
    sectionHeader: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    sectionEyebrow: {
      color: nwcColors.info,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_800ExtraBold",
      letterSpacing: 0.7,
      textTransform: "uppercase",
    },
    sectionTitle: {
      color: nwcColors.foreground,
      fontSize: 20,
      lineHeight: 26,
      fontFamily: "Poppins_800ExtraBold",
      letterSpacing: -0.25,
    },
    sectionAction: {
      minHeight: 44,
      paddingHorizontal: 5,
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
    },
    sectionActionText: {
      color: nwcColors.info,
      fontSize: 12,
      lineHeight: 15,
      fontFamily: "Poppins_800ExtraBold",
    },
    serviceRow: { flexDirection: "row", gap: 10 },
    stacked: { flexDirection: "column" },
    ordersSection: { gap: 8 },
    ordersList: { gap: 0, borderTopWidth: 1, borderTopColor: nwcColors.border },
    stateCard: {
      padding: 18,
      minHeight: 116,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderRadius: 10,
      backgroundColor: nwcColors.surfaceRaised,
    },
    stateCardCompact: { minHeight: 86 },
    stateIcon: {
      width: 44,
      height: 44,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    stateCopy: { flex: 1, gap: 2 },
    stateTitle: {
      color: nwcColors.foreground,
      fontSize: 14,
      lineHeight: 19,
      fontFamily: "Poppins_600SemiBold",
    },
    stateDetail: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_500Medium",
    },
    retryButton: {
      minHeight: 44,
      borderRadius: buttonRadius,
      paddingHorizontal: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.brandNavy,
    },
    retryText: {
      color: nwcColors.white,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_600SemiBold",
    },
  });
