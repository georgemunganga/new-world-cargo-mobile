import { ShipmentPayment } from "@/src/features/billing/components/shipment-payment";
import { intercityJourney } from "@/src/domain/tracking/intercity-journey";
import { trackingRouteOverview } from "@/src/domain/navigation/tracking-route";
import { DeliveryProgress, DeliverySummary } from "./delivery-progress";
import { DeliveryCancellation } from "./delivery-cancellation";
import { deliveryMilestone } from "@/src/domain/tracking/delivery-stages";
import Svg, { Line } from "react-native-svg";
import { usePickupManagement } from "@/src/features/pickups/hooks/use-pickup-management";
import { useCallback, type ReactNode } from "react";
import {
  Animated,
  BackHandler,
  ScrollView,
  TouchableOpacity,
  View,
} from "react-native";
import { sectionHeadingFont, Text } from "@/src/shared/ui/typography";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCustomerShipment } from "@/src/features/tracking/hooks/use-customer-shipment";
import { CustomerMap } from "@/src/features/navigation/maps/customer-map";
import { useLivePosition } from "@/src/features/tracking/components/use-live-position";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { useCustomerQuery } from "@/src/features/data/use-customer-query";
import { customerDashboardQuery } from "@/src/infrastructure/laravel/customer-dashboard";
import {
  currentStage,
  searchClock,
  searchDetail,
} from "@/src/domain/tracking/delivery-stages";
import { useEffect, useState } from "react";
import type { Shipment } from "@/src/domain/cargo";
import { useIsFocused } from "@react-navigation/native";
import {
  IconButton,
  PrimaryButton,
  SecondaryButton,
} from "@/src/shared/ui/nwc-ui";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { useBookingDraft } from "../state/booking-draft";
import { useLocalRouteSheet } from "../hooks/use-local-route-sheet";
import { localStopLabel } from "../local-stop-label";
import {
  waitingStatus,
  showPickupScan,
  cancellationOption,
} from "../local-waiting-status";
import { VehicleArt } from "./vehicle-art";
import { pickupTimeLabel } from "@/src/domain/booking/pickup-schedule";

export function LocalWaitingMap({
  resumed,
  shipmentId,
  busy,
  onHome,
  onOpen,
  children,
}: {
  resumed?: Shipment;
  shipmentId: string;
  busy: boolean;
  onHome: () => void;
  onOpen: () => void;
  children: ReactNode;
}) {
  const colors = useNwcColors();
  const { localDraft: draft } = useBookingDraft();
  const insets = useSafeAreaInsets();
  const state = useCustomerShipment(shipmentId, { pollIntervalMs: 15000 });
  const { title: fallback, terminal } = waitingStatus(state.shipment);
  const { customer } = useCustomerAuth();
  const focused = useIsFocused();
  const dashboard = useCustomerQuery({
    ...customerDashboardQuery(customer?.id),
    enabled: focused && !!customer && !terminal,
    refetchInterval: 10000,
  });
  const id = state.shipment?.id ?? shipmentId;
  const intercity = resumed?.service === "intercity" ? resumed : undefined;
  const overview = intercity && trackingRouteOverview(intercity);
  const pickup = overview?.pickup ?? (resumed ? resumed.pickup : draft.pickup);
  const destination =
    overview?.destination ??
    (resumed ? resumed.destination : draft.destination);
  const offline =
    dashboard.isStale ||
    dashboard.status === "error" ||
    state.isStale ||
    state.status === "error" ||
    state.status === "not-found";
  const [now, tick] = useState(Date.now);
  const stage =
    offline || terminal || !focused
      ? undefined
      : currentStage(dashboard.data?.stages, id, Math.max(now, Date.now()));
  useEffect(() => {
    if (!stage?.searching || !stage.expiresAt) return;
    const timer = setTimeout(
      () => {
        tick(Date.now());
        void dashboard.refresh();
      },
      Math.max(0, stage.expiresAt * 1000 - Date.now() + 10),
    );
    return () => clearTimeout(timer);
  }, [stage?.expiresAt, stage?.searching]);
  const journey = intercity && intercityJourney(intercity, stage?.phase);
  const expired = stage?.phase === "timed_out";
  const { snap, setSnap, panHandlers, sheetStyle, mapInset } =
    useLocalRouteSheet(
      false,
      () => {},
      "compact",
      (expired ? 410 : intercity ? 398 : 346) + insets.bottom,
    );
  const hidden = snap === "hidden",
    full = snap === "full";
  const eta = state.shipment?.etaLabel?.trim();
  const arrival =
    eta && !/^(to be confirmed|pending|unknown)$/i.test(eta)
      ? "ETA " + eta
      : undefined;
  const detail = journey
    ? journey.detail
    : stage && (stage.searching || expired)
      ? searchDetail(stage.phase)
      : stage?.phase === "assigned"
        ? (arrival ?? "Your courier will collect the parcel.")
        : stage?.phase === "in_transit"
          ? (arrival ?? "Your parcel is on the way.")
          : stage?.phase === "collected"
            ? "Your parcel has been picked up."
            : stage?.phase === "handover"
              ? "Your parcel is being transferred to the driver."
              : stage?.phase === "awaiting_customer"
                ? "Confirm only after receiving your parcel."
                : undefined;
  const refresh = () => {
    void dashboard.refresh();
    void state.refresh();
  };
  const live = useLivePosition(
    id,
    !offline &&
      !terminal &&
      !expired &&
      !stage?.searching &&
      !id.startsWith("booking-"),
  );
  const title =
    journey?.title ??
    stage?.label ??
    (fallback === "Awaiting review" ? "Delivery requested" : fallback);
  const details = state.shipment?.deliveryDetails;
  const request = details ?? (resumed ? undefined : draft);
  const schedule =
    request?.schedule === "scheduled" &&
    request.scheduledAt &&
    Number.isFinite(Date.parse(request.scheduledAt))
      ? pickupTimeLabel(request.scheduledAt)
      : request?.schedule === "later_today"
        ? "Later today"
        : undefined;
  const progress = journey
    ? journey.index
    : state.shipment
      ? deliveryMilestone(state.shipment.status, stage?.phase)
      : null;
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (snap === "compact") onHome();
          else setSnap("compact");
          return true;
        },
      );
      return () => subscription.remove();
    }, [snap, onHome, setSnap]),
  );
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1, marginTop: insets.top }}>
        <CustomerMap
          fill
          deliveryService={intercity ? "intercity" : "local"}
          mode="route-preview"
          purpose="tracking"
          searching={focused && !offline && !terminal && !!stage?.searching && !overview?.approximate}
          pickupPulse={focused && !offline && !intercity && !stage && showPickupScan(state.shipment, undefined, Boolean(schedule))}
          operatorPosition={live.point}
          pickup={pickup}
          destination={destination}
          bottomInset={mapInset}
        />
      </View>
      <View style={{ position: "absolute", top: insets.top + 10, left: 16 }}>
        <IconButton label={intercity ? "Go back" : "Back to home"} icon="arrow-left" onPress={onHome} />
      </View>
      {intercity && !hidden && !full && (
        <View style={{ position: "absolute", top: insets.top + 10, left: 70 }}>
          <IconButton
            label="Refresh tracking"
            icon="refresh"
            onPress={refresh}
          />
        </View>
      )}
      {hidden && (
        <View
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            bottom: insets.bottom + 12,
          }}
        >
          <PrimaryButton label={title} onPress={() => setSnap("compact")} />
        </View>
      )}
      <Animated.View
        pointerEvents={hidden ? "none" : "auto"}
        accessibilityElementsHidden={hidden}
        importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
        style={[
          {
            position: "absolute",
            left: 0,
            right: 0,
            backgroundColor: colors.background,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            overflow: "hidden",
            paddingBottom: hidden ? 0 : Math.max(12, insets.bottom),
          },
          sheetStyle,
        ]}
      >
        <View {...panHandlers}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={
              full ? "Collapse delivery details" : "Expand delivery details"
            }
            onPress={() => setSnap(full ? "compact" : "full")}
            style={{
              height: 44,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                backgroundColor: colors.border,
                width: 44,
                height: 5,
                borderRadius: 4,
              }}
            />
          </TouchableOpacity>
        </View>
        <ScrollView
          key={snap}
          contentContainerStyle={{
            paddingHorizontal: 20,
            gap: full ? 16 : 10,
            paddingBottom: full ? 20 : 8,
          }}
        >
          {intercity && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <Text
                accessibilityRole="header"
                style={{
                  color: colors.foreground,
                  fontFamily: sectionHeadingFont,
                  fontSize: 20,
                  flexShrink: 1,
                }}
              >
                City-to-City
              </Text>
              <Text
                selectable
                style={{
                  fontFamily: "Poppins_600SemiBold",
                  color: colors.muted,
                  fontSize: 12,
                  flexShrink: 1,
                }}
              >
                {intercity.reference}
              </Text>
            </View>
          )}
          {stage?.searching && stage.expiresAt ? (
            <SearchStatus
              title={title}
              phase={stage.phase}
              startedAt={stage.startedAt}
              expiresAt={stage.expiresAt}
            />
          ) : (
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  accessibilityLiveRegion="polite"
                  style={{
                    fontFamily: sectionHeadingFont,
                    fontSize: intercity ? 18 : 21,
                    color: colors.foreground,
                  }}
                >
                  {title}
                </Text>
                <Text
                  style={{
                    color: colors.muted,
                    fontSize: 14,
                    lineHeight: 20,
                  }}
                >
                  {offline
                    ? "Updates unavailable. Showing the last known status."
                    : journey
                      ? journey.detail
                      : terminal
                        ? "Open your booking for details."
                        : detail
                          ? detail
                          : schedule &&
                              (!state.shipment ||
                                state.shipment.status === "pending" ||
                                state.shipment.status === "pickup_scheduled")
                            ? "Pickup: " + schedule
                            : id.startsWith("booking-")
                              ? "Tracking starts when dispatch begins."
                              : (arrival ??
                                "This screen updates automatically.")}
                </Text>
              </View>
              {offline ? (
                <IconButton
                  label="Retry status"
                  icon="refresh"
                  onPress={refresh}
                />
              ) : (
                !resumed &&
                draft.vehicle && (
                  <View style={{ width: 76 }}>
                    <VehicleArt vehicle={draft.vehicle} />
                  </View>
                )
              )}
            </View>
          )}
          {progress !== null && (
            <DeliveryProgress index={progress} intercity={!!intercity} />
          )}
          {intercity && !full && overview?.approximate && (
            <Text style={{ fontSize: 12, color: colors.muted }}>
              Approximate route
            </Text>
          )}
          {intercity && full && (
            <View style={{ gap: 6 }}>
              {arrival && !terminal && (
                <Text
                  style={{
                    color: colors.foreground,
                    fontFamily: "Poppins_600SemiBold",
                  }}
                >
                  {arrival}
                </Text>
              )}
              {overview?.approximate && (
                <Text style={{ color: colors.muted }}>
                  Map pins show approximate areas.
                </Text>
              )}
              {intercity.updatedAt &&
                Number.isFinite(Date.parse(intercity.updatedAt)) && (
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    Last update {new Date(intercity.updatedAt).toLocaleString()}
                  </Text>
                )}
            </View>
          )}
          <ShipmentPayment id={id} compact={!full}/>
          {full && details && <DeliverySummary details={/^[1-9]\d*$/.test(id) ? {...details, quoteMinor: undefined} : details} />}
          <View
            style={{
              borderTopWidth: stage?.searching ? 0 : 1,
              borderColor: colors.border,
              paddingTop: stage?.searching ? 0 : 8,
              gap: 0,
            }}
          >
            {[pickup, destination].map((point, i) => (
              <View
                key={i}
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <View
                  style={{
                    width: 15,
                    alignSelf: "stretch",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <View
                    pointerEvents="none"
                    style={{
                      position: "absolute",
                      width: 15,
                      ...(i
                        ? { top: 0, bottom: "50%" }
                        : { top: "50%", bottom: 0 }),
                    }}
                  >
                    <Svg width="100%" height="100%">
                      <Line
                        x1="50%"
                        x2="50%"
                        y1="0"
                        y2="100%"
                        stroke={colors.muted}
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeDasharray="2 5"
                      />
                    </Svg>
                  </View>
                  <View
                    style={{
                      width: 13,
                      height: 13,
                      borderWidth: 2,
                      borderColor: colors.foreground,
                      borderRadius: i ? 3 : 7,
                      backgroundColor: i ? colors.primary : colors.background,
                    }}
                  />
                </View>
                <View
                  style={{
                    flex: 1,
                    paddingVertical: full ? 9 : 6,
                    gap: full ? 4 : 2,
                  }}
                >
                  {full && (
                    <Text
                      style={{
                        fontSize: 13,
                        lineHeight: 18,
                        color: colors.muted,
                      }}
                    >
                      {intercity
                        ? i
                          ? "Destination"
                          : "Pickup"
                        : i
                          ? "Recipient"
                          : "Sender"}
                    </Text>
                  )}
                  <Text
                    numberOfLines={full ? undefined : 1}
                    style={{
                      fontFamily: "Poppins_500Medium",
                      fontSize: 15,
                      color: colors.foreground,
                    }}
                  >
                    {localStopLabel(point) ||
                      point?.area ||
                      (i ? "Destination" : "Pickup")}
                  </Text>
                  {full &&
                    [i ? details?.recipient : details?.sender].map((contact) =>
                      contact && (contact.name || contact.phone) ? (
                        <Text
                          key={i}
                          selectable
                          style={{ color: colors.muted, fontSize: 14 }}
                        >
                          {[contact.name, contact.phone]
                            .filter(Boolean)
                            .join("  \u00b7  ")}
                        </Text>
                      ) : null,
                    )}
                </View>
              </View>
            ))}
          </View>
          {expired && (
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <View style={{ flex: 1 }}>
                <SecondaryButton
                  label={dashboard.isFetching ? "Checking..." : "Check again"}
                  onPress={refresh}
                  disabled={dashboard.isFetching}
                />
              </View>
              {!intercity && (
                <PickupAfterTimeout
                  shipmentId={id}
                  reference={state.shipment?.code}
                />
              )}
            </View>
          )}
          {full && live.control}
          {full && children}
        </ScrollView>
        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: full ? 12 : 8,
            borderTopWidth: full ? 1 : 0,
            borderTopColor: colors.border,
            flexDirection: "row",
            gap: 10,
            alignItems: "center",
          }}
        >
          {!intercity && (
            <DeliveryCancellation
              key={customer?.id + "-" + shipmentId}
              shipment={state.shipment}
              option={
                full && !busy
                  ? cancellationOption(
                      state.shipment,
                      id.startsWith("booking-")
                        ? state.isStale || state.status !== "success"
                        : offline,
                      progress,
                    )
                  : null
              }
              onDone={onHome}
              checkOrder={async () => {
                const result = await state.refetch({ cancelRefetch: false });
                return result.isSuccess ? (result.data ?? null) : null;
              }}
              onRefresh={refresh}
            />
          )}
          {!full && (!expired || !!intercity) && (
            <View style={{ flex: 1 }}>
              <SecondaryButton
                label={live.control ? "Live tracking" : intercity ? "Updates" : "Details"}
                icon={intercity ? "chevron-up" : "view-grid-outline"}
                onPress={() => setSnap("full")}
              />
            </View>
          )}
          <View style={{ flex: 1.2 }}>
            <PrimaryButton
              disabled={busy}
              label={
                intercity && full
                  ? "Back to map"
                  : intercity
                    ? terminal
                      ? "Shipment details"
                      : "Order details"
                    : id.startsWith("booking-")
                      ? "Open booking"
                      : "Open shipment"
              }
              onPress={intercity && full ? () => setSnap("compact") : onOpen}
            />
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

// Keep the once-per-second update out of the native map's render path.
function SearchStatus({
  title,
  phase,
  startedAt,
  expiresAt,
}: {
  title: string;
  phase: Parameters<typeof searchDetail>[0];
  startedAt?: number | null;
  expiresAt: number;
}) {
  const colors = useNwcColors();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);
  const { time, fraction } = searchClock(startedAt, expiresAt, now);
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text
            accessibilityRole="header"
            style={{
              fontFamily: sectionHeadingFont,
              fontSize: 19,
              color: colors.foreground,
            }}
          >
            {title}
          </Text>
          <Text style={{ fontSize: 14, color: colors.muted }}>
            {searchDetail(phase)}
          </Text>
        </View>
        <Text
          accessibilityLabel={"Search time remaining " + time}
          style={{
            backgroundColor: colors.foreground,
            color: colors.background,
            paddingHorizontal: 11,
            paddingVertical: 5,
            borderRadius: 13,
            overflow: "hidden",
            fontSize: 17,
            fontFamily: "Poppins_600SemiBold",
            fontVariant: ["tabular-nums"],
          }}
        >
          {time}
        </Text>
      </View>
      {fraction !== undefined && (
        <View
          style={{
            height: 5,
            backgroundColor: colors.homeCard,
            borderRadius: 4,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 5,
              width: (fraction * 100 + "%") as `${number}%`,
              backgroundColor: colors.primary,
              borderRadius: 4,
            }}
          />
        </View>
      )}
    </View>
  );
}

function PickupAfterTimeout({
  shipmentId,
  reference,
}: {
  shipmentId: string;
  reference?: string;
}) {
  const colors = useNwcColors();
  const { pickups, status, errorMessage } = usePickupManagement();
  const canSchedule =
    status === "success" &&
    !errorMessage &&
    pickups.some(
      (pickup) =>
        pickup.shipmentId === shipmentId &&
        ["requested", "scheduled", "rescheduled"].includes(pickup.status),
    );
  return (
    <TouchableOpacity
      accessibilityRole="button"
      style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 8 }}
      onPress={() =>
        canSchedule
          ? router.push({
              pathname: "/pickups/[shipmentId]",
              params: { shipmentId },
            })
          : router.push({
              pathname: "/support",
              params: { delivery: reference ?? shipmentId },
            })
      }
    >
      <Text
        style={{ fontFamily: "Poppins_600SemiBold", color: colors.foreground }}
      >
        {canSchedule ? "Manage pickup" : "Contact support"}
      </Text>
    </TouchableOpacity>
  );
}
