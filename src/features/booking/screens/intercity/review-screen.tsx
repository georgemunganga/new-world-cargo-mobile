import {useIsFocused} from "@react-navigation/native";
import { bookingIssues } from "@/src/domain/booking/booking-validation";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { useReviewedBookingQuote } from "@/src/features/booking/hooks/use-reviewed-booking-quote";
import {
  ShipmentTicket,
  ShipmentCharges,
} from "@/src/features/booking/components/shipment-ticket";
import { ShipmentReviewScreen } from "@/src/features/booking/components/shipment-review-screen";
import { useState } from "react";
import { router } from "expo-router";
import { Text } from "react-native";

import { BookingQuickEditDrawer } from "@/src/features/booking/components/booking-quick-edit-drawer";
import { SummaryRow } from "@/src/features/booking/components/booking-ui";

import { intercityFulfilmentEditChoices } from "@/src/features/booking/booking-review-edits";
import { intercitySteps } from "@/src/domain/booking/service-booking";
import { useSubmitBooking } from "@/src/features/booking/hooks/use-submit-booking";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function IntercityReviewScreen() {
  const nwcColors = useNwcColors();

  const { intercityDraft, updateIntercityDraft } = useBookingDraft();
  const submission = useSubmitBooking();
  const issues = bookingIssues("intercity", intercityDraft);
  const detailsComplete = issues.length === 0;
  const focused=useIsFocused();
  const pricing = useReviewedBookingQuote(
    "intercity",
    intercityDraft,
    updateIntercityDraft,
    detailsComplete&&focused,
  );
  const [collectionEditOpen, setCollectionEditOpen] = useState(false);
  const submit = async () => {
    if (!detailsComplete || !pricing.confirmable()) return;
    const result = await submission.submit(
      "intercity",
      intercityDraft,
      pricing.refresh,
    );
    if (result)
      router.replace({
        pathname: "/intercity/confirmation",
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
      serviceLabel="City-to-City"
      progressSteps={intercitySteps}
      title="Review shipment"
      detail="Check the route, cargo and total."
      continueLabel={
        pricing.loading
          ? "Updating price..."
          : pricing.error
            ? "Retry price"
            : submission.status === "submitting"
              ? "Submitting..."
              : "Confirm shipment request"
      }
      continueDisabled={
        !detailsComplete ||
        pricing.loading ||
        submission.status === "submitting"
      }
      onContinue={submit}
    >
      {!detailsComplete ? <Text accessibilityRole="alert" style={{ color: nwcColors.tintB42318 }}>{issues[0]?.message}</Text> : null}
      <ShipmentTicket
        draft={intercityDraft}
        onEditRoute={() => router.push("/intercity/route?edit=route" as never)}
        onEditCargo={() => router.push("/intercity/route?edit=cargo" as never)}
        onEditContacts={() => router.push("/intercity/route?edit=contacts" as never)}
      />
      <SummaryRow
        label="Collection"
        value={
          intercityDraft.fulfilment === "door_delivery"
            ? "Door delivery"
            : "Collection point"
        }
        onEdit={() => setCollectionEditOpen(true)}
      />
      {intercityDraft.supportingDocument ? (
        <SummaryRow
          label="Document"
          value={intercityDraft.supportingDocument.name}
          onEdit={() => router.push("/intercity/route?edit=cargo" as never)}
        />
      ) : null}
      <ShipmentCharges
        quote={detailsComplete ? intercityDraft.quote : undefined}
        loading={pricing.loading}
        error={pricing.error}
      />
      {submission.errorMessage ? (
        <Text
          style={{
            color: nwcColors.tintB42318,
            fontSize: 12,
            fontWeight: "700",
          }}
        >
          {submission.errorMessage}
        </Text>
      ) : null}
      <BookingQuickEditDrawer<"collection" | "door_delivery">
        visible={collectionEditOpen}
        overline="Collection"
        title="Change collection"
        detail="Update this preference without leaving your review."
        value={
          (intercityDraft.fulfilment ?? "collection") as
            | "collection"
            | "door_delivery"
        }
        choices={intercityFulfilmentEditChoices}
        approveLabel="Update collection"
        onDismiss={() => setCollectionEditOpen(false)}
        onApprove={(fulfilment) => {
          updateIntercityDraft({ fulfilment,quote:undefined });
          setCollectionEditOpen(false);
        }}
      />
    </ShipmentReviewScreen>
  );
}
