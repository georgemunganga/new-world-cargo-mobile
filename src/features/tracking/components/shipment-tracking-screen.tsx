import { ShipmentPayment } from "@/src/features/billing/components/shipment-payment";
import { shipmentServiceLabels } from "@/src/domain/shipment-service";
import { nextShipmentStep } from "@/src/domain/tracking/next-shipment-step";

import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { useState } from "react";
import { Linking, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router } from "expo-router";
import { LiveTrackingMap } from "@/src/features/tracking/components/live-tracking-map";
import {
  DeliveryProgressCard,
  LiveShipmentContextCard,
  TrackingContactCard,
  TrackingActionList,
  TrackingHistoryPanel,
  TrackingReferenceActions,
} from "@/src/features/tracking/components/tracking-cards";
import { IconButton, Screen } from "@/src/shared/ui/nwc-ui";
import { getLiveTrackingHistory } from "@/src/domain/tracking/live-tracking-history";
import { trackingRouteOverview } from "@/src/domain/navigation/tracking-route";

import type { Shipment } from "@/src/domain/cargo";

export function ShipmentTrackingScreen({
  shipment,
  isStale,
  onRefresh,
  customerActions = false,
}: {
  shipment: Shipment;
  isStale?: boolean;
  onRefresh: () => void;
  customerActions?: boolean;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const [historyOpen, setHistoryOpen] = useState(true);
  const route = trackingRouteOverview(shipment);
  const service = shipmentServiceLabels[shipment.service];
  const next = nextShipmentStep(shipment);
  const contact = shipment.trackingContact;

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.page}
      >
        <View style={route.mapped === "none" ? { height: 64 } : styles.map}>
          {route.mapped !== "none" && <LiveTrackingMap shipment={shipment} />}
          <View style={styles.controls}>
            <IconButton
              label="Go back"
              icon="arrow-left"
              onPress={() => router.back()}
            />
            <IconButton
              label="Refresh tracking"
              icon="refresh"
              onPress={onRefresh}
            />
          </View>
        </View>
        <View style={styles.content}>
          <Text style={styles.service}>{service}</Text>
          {isStale ? (
            <Text accessibilityRole="alert" style={styles.note}>
              Connection interrupted. Showing the last saved tracking
              information.
            </Text>
          ) : null}
          {route.mapped === "none" ? (
            <Text style={styles.note}>Route locations are not yet available.</Text>
          ) : route.mapped !== "both" ? (
            <Text style={styles.note}>
              {route.approximate ? "Approximate location. " : ""}
              {route.mapped === "origin"
                ? "Origin area only. The destination pin is not yet available."
                : "Destination area only. The origin pin is not yet available."}
            </Text>
          ) : route.approximate ? (
            <Text style={styles.note}>
              Pins show the route’s approximate areas. Shipment events show the
              latest recorded movement.
            </Text>
          ) : null}
          <LiveShipmentContextCard shipment={shipment} />
          {customerActions && <ShipmentPayment id={shipment.id}/>}
          <TrackingReferenceActions reference={shipment.reference} />
          {customerActions && contact ? (
            <TrackingContactCard
              contact={contact}
              onCall={() => void Linking.openURL(`tel:${contact.phone}`)}
              onMessage={() =>
                router.push({
                  pathname: "/support",
                  params: { delivery: shipment.reference },
                })
              }
            />
          ) : null}
          {next && !isStale && (
            <View
              style={{
                gap: 5,
                borderRadius: 20,
                padding: 16,
                backgroundColor: nwcColors.surfaceRaised,
              }}
            >
              <Text
                style={{
                  fontFamily: "Poppins_600SemiBold",
                  fontSize: 15,
                  color: nwcColors.foreground,
                }}
              >
                What happens next
              </Text>
              <Text
                style={{
                  color: nwcColors.foreground,
                  fontSize: 14,
                  lineHeight: 21,
                }}
              >
                {next}
              </Text>
            </View>
          )}
          {!shipment.id.startsWith("booking-") && (
            <DeliveryProgressCard shipment={shipment} />
          )}
          {customerActions ? (
            <TrackingActionList
              onOrder={() => router.push(`/orders/${shipment.id}` as never)}
              onSupport={() =>
                router.push({
                  pathname: "/support",
                  params: { delivery: shipment.reference },
                })
              }
              onPickup={
                shipment.service !== "custom" &&
                shipment.status === "pending" &&
                !shipment.id.startsWith("booking-")
                  ? () => router.push(`/pickups/${shipment.id}` as never)
                  : undefined
              }
              onDelivery={
                shipment.status === "out_for_delivery"
                  ? () =>
                      router.push(`/shipments/${shipment.id}/manage` as never)
                  : undefined
              }
            />
          ) : null}
          {shipment.trackingEvents?.length ? (
            <TrackingHistoryPanel
              events={getLiveTrackingHistory(shipment)}
              open={historyOpen}
              onToggle={() => setHistoryOpen((value) => !value)}
            />
          ) : (
            <Text style={styles.note}>
              No shipment events have been recorded yet.
            </Text>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}
const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: { paddingBottom: 32 },
    map: { height: 328 },
    controls: {
      position: "absolute",
      top: 16,
      left: 20,
      flexDirection: "row",
      gap: 10,
    },
    content: { padding: 20, gap: 20 },
    service: {
      fontFamily: "Poppins_800ExtraBold",
      fontSize: 20,
      lineHeight: 28,
      color: nwcColors.foreground,
    },
    note: {
      fontFamily: "Poppins_500Medium",
      fontSize: 12,
      lineHeight: 18,
      color: nwcColors.muted,
    },
  });
