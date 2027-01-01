import { useIsFocused } from "@react-navigation/native";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { PickupScheduleControl } from "@/src/features/booking/components/pickup-schedule-control";
import {
  ShipmentTicket,
  ShipmentCharges,
} from "@/src/features/booking/components/shipment-ticket";
import { ShipmentReviewScreen } from "@/src/features/booking/components/shipment-review-screen";
import { useReviewedBookingQuote } from "@/src/features/booking/hooks/use-reviewed-booking-quote";
import { StyleSheet, Text, View } from "react-native";
import { router, type Href } from "expo-router";

import { useSubmitBooking } from "@/src/features/booking/hooks/use-submit-booking";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

import { bookingIssues } from "@/src/domain/booking/booking-validation";

export default function LocalDeliveryReviewScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { localDraft, updateLocalDraft, setBookingStep } = useBookingDraft();
  const focused = useIsFocused();
  const submission = useSubmitBooking();
  const issues = bookingIssues("local", localDraft);
  const detailsComplete = issues.length === 0;
  const pricing = useReviewedBookingQuote(
    "local",
    localDraft,
    updateLocalDraft,
    detailsComplete && focused,
  );
  const edit = (
    route:
      | "/local-delivery/route"
      | "/local-delivery/parcel"
      | "/local-delivery/contacts",
    step: "route" | "parcel" | "contacts",
  ) => {
    setBookingStep(step);
    router.push({ pathname: route, params: { fromReview: "1" } } as Href);
  };
  const submit = async () => {
    if (!detailsComplete || !pricing.confirmable()) return;
    const result = await submission.submit(
      "local",
      localDraft,
      pricing.refresh,
    );
    if (result)
      router.replace({
        pathname: "/local-delivery/confirmation",
        params: {
          shipmentId: result.id,
          reference: result.reference,
          ...(result.confirmationCode
            ? { confirmationCode: result.confirmationCode }
            : {}),
        },
      } as never);
  };
  return (
    <ShipmentReviewScreen
      activeStep="review"
      title="Review delivery"
      detail="Check the stops, pickup time and price."
      continueLabel={
        pricing.loading
          ? "Updating price..."
          : pricing.error
            ? "Retry price"
            : submission.status === "submitting"
              ? "Submitting..."
              : "Confirm delivery request"
      }
      continueDisabled={
        !detailsComplete ||
        pricing.loading ||
        submission.status === "submitting"
      }
      onContinue={submit}
    >
      {!detailsComplete ? (
        <Text accessibilityRole="alert" style={styles.errorText}>
          {issues[0]?.message}
        </Text>
      ) : null}
      <ShipmentTicket
        draft={localDraft}
        onEditRoute={() => edit("/local-delivery/route", "route")}
        onEditCargo={() => edit("/local-delivery/parcel", "parcel")}
        onEditContacts={() => edit("/local-delivery/contacts", "contacts")}
      />
      <PickupScheduleControl
        value={
          localDraft.schedule === "scheduled"
            ? localDraft.scheduledAt
            : undefined
        }
        onChange={(scheduledAt) =>
          updateLocalDraft({
            schedule: scheduledAt ? "scheduled" : "as_soon_as_possible",
            scheduledAt,
            quote: undefined,
          })
        }
      />
      {submission.errorMessage ? (
        <Text style={styles.errorText}>{submission.errorMessage}</Text>
      ) : null}
      <ShipmentCharges
        quote={detailsComplete ? localDraft.quote : undefined}
        loading={pricing.loading}
        error={pricing.error}
      />
      <View style={styles.terms}>
        <Text style={styles.termsText}>
          By continuing, you confirm that the cargo is permitted for local
          transport and that the pickup and delivery details are accurate.
        </Text>
      </View>
    </ShipmentReviewScreen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    reviewCard: { paddingVertical: 2 },
    quoteState: {
      borderRadius: 18,
      backgroundColor: nwcColors.surfaceRaised,
      padding: 16,
      gap: 9,
    },
    quoteTitle: {
      color: nwcColors.foreground,
      fontSize: 15,
      lineHeight: 21,
      fontWeight: "800",
    },
    quoteDetail: {
      color: nwcColors.info,
      fontSize: 13,
      lineHeight: 19,
      fontWeight: "600",
    },
    errorText: {
      color: nwcColors.error,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_700Bold",
    },
    terms: {
      borderRadius: 14,
      backgroundColor: nwcColors.surfaceRaised,
      padding: 14,
    },
    termsText: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 18,
      fontWeight: "600",
    },
  });
