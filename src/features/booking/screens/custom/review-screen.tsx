import { stopText } from "@/src/domain/booking/custom-route";
import { useState } from "react";
import { router } from "expo-router";
import { Text } from "@/src/shared/ui/typography";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { bookingIssues } from "@/src/domain/booking/booking-validation";
import { useBookingDraft } from "../../state/booking-draft";
import { useSubmitBooking } from "../../hooks/use-submit-booking";
import { ShipmentReviewScreen } from "../../components/shipment-review-screen";
import { ShipmentTicket } from "../../components/shipment-ticket";
import { SummaryRow } from "../../components/booking-ui";
import { customRequestEditChoices } from "../../booking-review-edits";
import { CustomEditor, type Field } from "./custom-editor";

export default function CustomReviewScreen() {
  const { customDraft } = useBookingDraft();
  const c = useNwcColors();
  const submission = useSubmitBooking();
  const busy = submission.status === "submitting";
  const [field, setField] = useState<Field | null>(null);
  const issues = bookingIssues("custom", customDraft);
  const request = customRequestEditChoices.find(
    (o) => o.id === customDraft.requestType,
  );
  const submit = async () => {
    if (issues.length) return;
    const result = await submission.submit("custom", customDraft);
    if (result)
      router.replace({
        pathname: "/custom/confirmation",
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
      serviceLabel="Custom request"
      progressSteps={[]}
      title="Review request"
      detail="NWC will review your request and confirm the price. No payment is due now."
      continueLabel={busy ? "Sending..." : "Submit request"}
      continueDisabled={busy || !!issues.length}
      onContinue={submit}
    >
      <SummaryRow
        label="Request type"
        value={request?.title ?? "Choose type"}
        onEdit={busy ? undefined : () => setField("request")}
      />
      {customDraft.requestDetail?.trim() && (
        <Text style={{ color: c.foreground }}>{customDraft.requestDetail}</Text>
      )}
      {customDraft.stops?.map((point, index) => (
        <SummaryRow
          key={index}
          label={"Stop " + (index + 1)}
          value={stopText(point)}
          onEdit={
            busy
              ? undefined
              : () => router.push("/custom/route?edit=route" as never)
          }
        />
      ))}
      <ShipmentTicket
        draft={customDraft}
        onEditRoute={
          busy
            ? undefined
            : () =>
                router.push({
                  pathname: "/custom/route",
                  params: { edit: "route" },
                } as never)
        }
        onEditContacts={busy ? undefined : () => setField("contact")}
        onEditCargo={busy ? undefined : () => setField("cargo")}
      />
      {!!customDraft.cargoDescription?.trim() && (
        <SummaryRow
          label="Cargo note"
          value={customDraft.cargoDescription}
          onEdit={busy ? undefined : () => setField("cargo")}
        />
      )}
      {!!(issues.length || submission.errorMessage) && (
        <Text accessibilityRole="alert" style={{ color: c.error }}>
          {issues[0]?.message || submission.errorMessage}
        </Text>
      )}
      {field && <CustomEditor field={field} close={() => setField(null)} />}
    </ShipmentReviewScreen>
  );
}
