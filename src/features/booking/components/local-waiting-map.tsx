import { useCallback, type ReactNode } from "react";
import {
  Animated,
  BackHandler,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCustomerShipment } from "@/src/features/tracking/hooks/use-customer-shipment";
import { CustomerMap } from "@/src/features/navigation/maps/customer-map";
import { useLivePosition } from "@/src/features/tracking/components/use-live-position";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { useCustomerQuery } from "@/src/features/data/use-customer-query";
import { customerDashboardQuery } from "@/src/infrastructure/laravel/customer-dashboard";
import { currentStage } from "@/src/domain/tracking/delivery-stages";
import { useEffect, useState } from "react";
import type { Shipment } from "@/src/domain/cargo";
import { useIsFocused } from "@react-navigation/native";
import { IconButton, PrimaryButton } from "@/src/shared/ui/nwc-ui";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { useBookingDraft } from "../state/booking-draft";
import { useLocalRouteSheet } from "../hooks/use-local-route-sheet";
import { localStopLabel } from "../local-stop-label";
import { waitingStatus } from "../local-waiting-status";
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
  const { snap, setSnap, panHandlers, sheetStyle, mapInset } =
    useLocalRouteSheet(false, () => {}, "compact", 338 + insets.bottom);
  const hidden = snap === "hidden",
    full = snap === "full";
  const state = useCustomerShipment(shipmentId, { pollIntervalMs: 15000 });
  const { title: fallback, terminal } = waitingStatus(state.shipment);
  const { customer } = useCustomerAuth();
  const focused = useIsFocused();
  const dashboard = useCustomerQuery({
    ...customerDashboardQuery(customer?.id),
    enabled: focused && !!customer && !terminal,
    refetchInterval: 15000,
  });
  const id = state.shipment?.id ?? shipmentId;
  const pickup = resumed ? resumed.pickup : draft.pickup;
  const destination = resumed ? resumed.destination : draft.destination;
  const offline =
    state.isStale || state.status === "error" || state.status === "not-found";
  const [now, tick] = useState(Date.now);
  const stage =
    offline || terminal || !focused || dashboard.isStale
      ? undefined
      : currentStage(dashboard.data?.stages, id, Math.max(now, Date.now()));
  useEffect(() => {
    if (!stage?.searching || !stage.expiresAt) return;
    const timer = setTimeout(
      () => tick(Date.now()),
      Math.max(0, stage.expiresAt * 1000 - Date.now() + 10),
    );
    return () => clearTimeout(timer);
  }, [stage?.expiresAt, stage?.searching]);
  const live = useLivePosition(
    id,
    !offline && !terminal && !id.startsWith("booking-"),
  );
  const title =
    stage?.label ??
    (fallback === "Awaiting review" ? "Delivery requested" : fallback);
  const schedule = resumed
    ? undefined
    : draft.schedule === "scheduled" && draft.scheduledAt
      ? pickupTimeLabel(draft.scheduledAt)
      : draft.schedule === "later_today"
        ? "Later today"
        : undefined;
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
          deliveryService="local"
          mode="route-preview"
          searching={stage?.searching}
          operatorPosition={live.point}
          pickup={pickup}
          destination={destination}
          bottomInset={mapInset}
        />
      </View>
      <View style={{ position: "absolute", top: insets.top + 10, left: 16 }}>
        <IconButton label="Back to home" icon="arrow-left" onPress={onHome} />
      </View>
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
            gap: 14,
            paddingBottom: 16,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text
                accessibilityLiveRegion="polite"
                style={{
                  fontFamily: "Poppins_700Bold",
                  fontSize: 21,
                  color: colors.foreground,
                }}
              >
                {title}
              </Text>
              <Text
                style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}
              >
                {offline
                  ? "Updates unavailable. Showing the last known status."
                  : terminal
                    ? "Open your booking for details."
                    : stage?.searching
                      ? "Waiting for a courier to accept."
                      : schedule &&
                          (!state.shipment ||
                            state.shipment.status === "pending" ||
                            state.shipment.status === "pickup_scheduled")
                        ? "Pickup: " + schedule
                        : state.shipment?.etaLabel ||
                          "This screen updates automatically."}
              </Text>
            </View>
            {offline ? (
              <IconButton
                label="Retry status"
                icon="refresh"
                onPress={() => void state.refresh()}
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
          <View
            style={{
              borderTopWidth: 1,
              borderColor: colors.border,
              paddingTop: 12,
              gap: 12,
            }}
          >
            {[pickup, destination].map((point, i) => (
              <View
                key={i}
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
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
                <Text
                  numberOfLines={full ? undefined : 1}
                  style={{
                    flex: 1,
                    fontFamily: "Poppins_500Medium",
                    fontSize: 15,
                    color: colors.foreground,
                  }}
                >
                  {localStopLabel(point) ||
                    point?.area ||
                    (i ? "Destination" : "Pickup")}
                </Text>
              </View>
            ))}
          </View>
          {full && live.control}
          {full ? (
            children
          ) : (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setSnap("full")}
              style={{
                borderRadius: 24,
                backgroundColor: colors.surfaceRaised,
                minHeight: 48,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  color: colors.foreground,
                  fontFamily: "Poppins_600SemiBold",
                }}
              >
                {live.control
                  ? "Live location and details"
                  : "View tracking details"}
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
        <View style={{ paddingHorizontal: 18, paddingTop: 8 }}>
          <PrimaryButton
            disabled={busy}
            label={id.startsWith("booking-") ? "Open booking" : "Open shipment"}
            onPress={onOpen}
          />
        </View>
      </Animated.View>
    </View>
  );
}
