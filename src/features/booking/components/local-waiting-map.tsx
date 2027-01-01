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
import { LocalDeliveryMapBackdrop } from "@/src/features/navigation/maps/local-delivery-map-backdrop";
import { IconButton, PrimaryButton } from "@/src/shared/ui/nwc-ui";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { useBookingDraft } from "../state/booking-draft";
import { useLocalRouteSheet } from "../hooks/use-local-route-sheet";
import { localStopLabel } from "../local-stop-label";
import { waitingStatus } from "../local-waiting-status";
import { VehicleArt } from "./vehicle-art";
import { pickupTimeLabel } from "@/src/domain/booking/pickup-schedule";

export function LocalWaitingMap({
  shipmentId,
  busy,
  onHome,
  onOpen,
  children,
}: {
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
  const { title, terminal } = waitingStatus(state.shipment);
  const offline =
    state.isStale || state.status === "error" || state.status === "not-found";
  const schedule =
    draft.schedule === "scheduled" && draft.scheduledAt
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
        <LocalDeliveryMapBackdrop
          pickup={draft.pickup}
          destination={draft.destination}
          routeReady={!!draft.pickup && !!draft.destination}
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
            {[draft.pickup, draft.destination].map((point, i) => (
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
                View tracking details
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
        <View style={{ paddingHorizontal: 18, paddingTop: 8 }}>
          <PrimaryButton
            disabled={busy}
            label={
              shipmentId.startsWith("booking-")
                ? "Open booking"
                : "Open shipment"
            }
            onPress={onOpen}
          />
        </View>
      </Animated.View>
    </View>
  );
}
