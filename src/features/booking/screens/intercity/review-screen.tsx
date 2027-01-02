import {useIsFocused} from "@react-navigation/native";
import { bookingIssues } from "@/src/domain/booking/booking-validation";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { useReviewedBookingQuote } from "@/src/features/booking/hooks/use-reviewed-booking-quote";
import {
  ShipmentTicket,
  ShipmentCharges,
} from "@/src/features/booking/components/shipment-ticket";
import { ShipmentReviewScreen } from "@/src/features/booking/components/shipment-review-screen";
import { router } from "expo-router";
import { Text } from "@/src/shared/ui/typography";

import { SummaryRow } from "@/src/features/booking/components/booking-ui";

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
      submitting={submission.busy}
      activeStep="review"
      serviceLabel="City-to-City"
      progressSteps={intercitySteps}
      title="Review shipment"
      detail="Check your route and cargo."
      continueLabel={
        pricing.loading
          ? "Updating price..."
          : pricing.error
            ? "Retry price"
            : submission.busy
              ? "Submitting..."
              : "Confirm shipment request"
      }
      continueDisabled={
        !detailsComplete ||
        pricing.loading ||
        submission.busy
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
        label="Delivery option"
        value={
          intercityDraft.fulfilment === "door_delivery"
            ? "Door delivery"
            : intercityDraft.destinationAddress?.label || "Branch collection"
        }
        onEdit={() => router.push("/intercity/route?edit=destination" as never)}
      />
      {intercityDraft.supportingDocument ? (
        <SummaryRow
          label="Document"
          value={intercityDraft.supportingDocument.name}
          onEdit={() => router.push("/intercity/route?edit=cargo" as never)}
        />
      ) : null}
      {intercityDraft.packageType==="container" && <SummaryRow label="Packaging" value="Shipping container" onEdit={()=>router.push("/intercity/route?edit=cargo" as never)}/>}
      <SummaryRow
        label={intercityDraft.handling==="fragile"?"Fragile cargo":"Packed weight"}
        value={Number((intercityDraft.cargoItems??[]).reduce((kg,item)=>kg+Number(item.weight||0)*item.quantity,0).toFixed(3))+" kg"}
        onEdit={() => router.push("/intercity/route?edit=cargo" as never)}
      />
      <Text style={{color:nwcColors.muted}}>The price may change if the measured weight differs.</Text>
      <ShipmentCharges
        quote={detailsComplete && !pricing.error && !pricing.loading ? intercityDraft.quote : undefined}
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
    </ShipmentReviewScreen>
  );
}
