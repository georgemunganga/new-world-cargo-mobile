import { useNwcColors, type NwcPalette } from "@/ui/use-nwc-colors";
import { PickupScheduleControl } from "@/features/booking/components/pickup-schedule-control";
import {
  isPickupTimeValid,
  localPickupScheduleSelection,
} from "@/lib/pickup-schedule";
import { localScheduleEditChoices } from "@/lib/booking-review-edits";
import {
  ShipmentTicket,
  ShipmentCharges,
} from "@/features/booking/components/shipment-ticket";
import { ShipmentReviewScreen } from "@/features/booking/components/shipment-review-screen";
import { useReviewedBookingQuote } from "@/lib/use-cases/use-reviewed-booking-quote";
import { StyleSheet, Text, View } from "react-native";
import { router, type Href } from "expo-router";

import { hasCompleteCargoItems } from "@/lib/booking-cargo";

import { useSubmitBooking } from "@/lib/use-cases/use-submit-booking";
import { useBookingDraft } from "@/stores/booking-draft";

import { isValidPhoneInput } from "@/lib/auth-flow";
import {
  BookingSection,
  ChoiceTile,
} from "@/features/booking/components/booking-ui";

export default function LocalDeliveryReviewScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { localDraft, updateLocalDraft, setBookingStep } = useBookingDraft();
  const submission = useSubmitBooking();
  const detailsComplete = Boolean(
    localDraft.pickup?.detail &&
    localDraft.destination?.detail &&
    localDraft.pickup?.area &&
    localDraft.destination?.area &&
    localDraft.sender?.name.trim() &&
    localDraft.receiver?.name.trim() &&
    isValidPhoneInput(localDraft.sender?.phone ?? "") &&
    isValidPhoneInput(localDraft.receiver?.phone ?? "") &&
    hasCompleteCargoItems(localDraft.cargoItems ?? []) &&
    (localDraft.schedule === "scheduled"
      ? isPickupTimeValid(localDraft.scheduledAt)
      : true),
  );
  const pricing = useReviewedBookingQuote(
    "local",
    localDraft,
    updateLocalDraft,
  );
  const edit = (
    route:
      | "/local-delivery/route"
      | "/local-delivery/parcel"
      | "/local-delivery/contacts",
    step: "route" | "parcel" | "contacts",
  ) => {
    setBookingStep(step);
    router.push(route as Href);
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
      detail="Check the details before you submit the booking request."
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
          Complete the route, cargo, contacts and pickup time using the edit
          buttons below.
        </Text>
      ) : null}
      <ShipmentTicket
        draft={localDraft}
        onEditRoute={() => edit("/local-delivery/route", "route")}
        onEditCargo={() => edit("/local-delivery/parcel", "parcel")}
        onEditContacts={() => edit("/local-delivery/contacts", "contacts")}
      />
      {localDraft.schedule === "scheduled" ? (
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
      ) : null}
      <BookingSection label="Pickup timing">
        {localScheduleEditChoices.map((choice) => (
          <ChoiceTile
            key={choice.id}
            title={choice.title}
            detail={choice.detail}
            icon={choice.icon}
            selected={localDraft.schedule === choice.id}
            onPress={() =>
              updateLocalDraft({
                ...localPickupScheduleSelection(
                  choice.id,
                  localDraft.scheduledAt,
                ),
                quote: undefined,
              })
            }
          />
        ))}
      </BookingSection>
      {submission.errorMessage ? (
        <Text style={styles.errorText}>{submission.errorMessage}</Text>
      ) : null}
      <ShipmentCharges
        quote={localDraft.quote}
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
