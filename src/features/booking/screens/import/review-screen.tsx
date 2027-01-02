import { vehicleLabels } from "../../local-vehicle";
import { useIsFocused } from "@react-navigation/native";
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
import { Text } from "@/src/shared/ui/typography";

import { BookingQuickEditDrawer } from "@/src/features/booking/components/booking-quick-edit-drawer";
import { SummaryRow } from "@/src/features/booking/components/booking-ui";

import { importMethodEditChoices } from "@/src/features/booking/booking-review-edits";
import { importSteps } from "@/src/domain/booking/service-booking";
import { useSubmitBooking } from "@/src/features/booking/hooks/use-submit-booking";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function ImportReviewScreen() {
  const nwcColors = useNwcColors();

  const { importDraft, updateImportDraft } = useBookingDraft();
  const submission = useSubmitBooking();
  const issues = bookingIssues("import", importDraft);
  const home =
    importDraft.destinationAddress && !importDraft.destinationBranchId;
  const detailsComplete =
    issues.length === 0 && (!home || !!importDraft.receivingHubBranchId);
  const focused = useIsFocused();
  const pricing = useReviewedBookingQuote(
    "import",
    importDraft,
    updateImportDraft,
    detailsComplete && focused,
  );
  const [methodEditOpen, setMethodEditOpen] = useState(false);
  const submit = async () => {
    if (!detailsComplete || !pricing.confirmable()) return;
    const result = await submission.submit(
      "import",
      importDraft,
      pricing.refresh,
    );
    if (result)
      router.replace({
        pathname: "/import/confirmation",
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
      serviceLabel="International Imports"
      progressSteps={importSteps}
      title="Review your import"
      detail="Check your route, freight method and cargo."
      continueLabel={
        pricing.loading
          ? "Updating price..."
          : pricing.error
            ? "Retry price"
            : submission.status === "submitting"
              ? "Submitting..."
              : importDraft.quote?.breakdown?.pricingStatus==="pending_operations_pricing"?"Request a quote": "Confirm import request"
      }
      continueDisabled={
        !detailsComplete ||
        pricing.loading ||
        submission.status === "submitting"
      }
      onContinue={submit}
    >
      {!detailsComplete ? (
        <Text accessibilityRole="alert" style={{ color: nwcColors.tintB42318 }}>
          {issues[0]?.message ?? "Check availability for your delivery address."}
        </Text>
      ) : null}
      <ShipmentTicket
        draft={importDraft}
        onEditRoute={() => router.push("/import/route?edit=route" as never)}
        onEditCargo={() => router.push("/import/route?edit=cargo" as never)}
        onEditContacts={() =>
          router.push("/import/route?edit=contacts" as never)
        }
      />
      <SummaryRow
        label="Shipping method"
        value={importDraft.method === "air" ? "Air freight" : "Sea freight"}
        onEdit={() => setMethodEditOpen(true)}
      />
      {home && (
        <SummaryRow
          label="Deliver to my address"
          value={
            [

              importDraft.onwardDelivery === "local"
                ? "Local delivery"
                : importDraft.onwardDelivery === "intercity"
                  ? "City-to-City"
                  : undefined,
              importDraft.onwardVehicle &&
                vehicleLabels[importDraft.onwardVehicle],
            ]
              .filter(Boolean)
              .join(" \u00b7 ") || "Check delivery address"
          }
          onEdit={() => router.push("/import/route?edit=route" as never)}
        />
      )}
      {importDraft.supportingDocument ? (
        <SummaryRow
          label="Document"
          value={importDraft.supportingDocument.name}
          onEdit={() => router.push("/import/route?edit=cargo" as never)}
        />
      ) : null}
      <ShipmentCharges
        international
        quote={detailsComplete ? importDraft.quote : undefined}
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
      <BookingQuickEditDrawer<"air" | "sea">
        visible={methodEditOpen}
        overline="Import method"
        title="Change freight method"
        detail="Change this preference without leaving your review."
        value={(importDraft.method ?? "air") as "air" | "sea"}
        choices={importMethodEditChoices}
        approveLabel="Update method"
        onDismiss={() => setMethodEditOpen(false)}
        onApprove={(method) => {
          updateImportDraft({ method, quote: undefined });
          setMethodEditOpen(false);
        }}
      />
    </ShipmentReviewScreen>
  );
}
