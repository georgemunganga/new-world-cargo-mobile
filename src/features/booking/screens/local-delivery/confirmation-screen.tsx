import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { StyleSheet, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";

import { BookingConfirmation } from "@/src/features/booking/components/booking-confirmation";
import { Card } from "@/src/shared/ui/nwc-ui";

import { pickupTimeLabel } from "@/src/domain/booking/pickup-schedule";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function LocalDeliveryConfirmationScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { localDraft, resetLocalDraft } = useBookingDraft();
  const pickupLabel =
    localDraft.schedule === "scheduled" && localDraft.scheduledAt
      ? pickupTimeLabel(localDraft.scheduledAt)
      : localDraft.schedule === "later_today"
        ? "Later today"
        : "Earliest available pickup";

  return (
    <BookingConfirmation
      service="local"
      icon="check"
      title="Delivery requested"
      detail="Track your request in Shipments. Payment is available in Bills once invoiced."
      onReset={resetLocalDraft}
    >
      <Card style={styles.card}>
        <Text style={styles.cardLabel}>Route summary</Text>
        <Text
          style={styles.route}
        >{`${localDraft.pickup?.area || "Pickup"} → ${localDraft.destination?.area || "Delivery"}`}</Text>
        <View style={styles.divider} />
        <Text
          style={styles.cardDetail}
        >{`${localDraft.receiver?.name || "Receiver"} · ${pickupLabel}`}</Text>
      </Card>
    </BookingConfirmation>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    card: { gap: 7 },
    cardLabel: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 16,
      fontWeight: "800",
      letterSpacing: 0.5,
      textTransform: "uppercase",
    },
    route: {
      color: nwcColors.foreground,
      fontSize: 18,
      lineHeight: 24,
      fontWeight: "800",
    },
    divider: {
      height: 1,
      backgroundColor: nwcColors.border,
      marginVertical: 7,
    },
    cardDetail: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 18,
      fontWeight: "700",
    },
  });
