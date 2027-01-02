import { bookingIssues } from "@/src/domain/booking/booking-validation";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router, type Href } from "expo-router";

import { BookingQuickEditDrawer } from "@/src/features/booking/components/booking-quick-edit-drawer";
import {
  BookingScreen,
  BookingSection,
  SummaryRow,
} from "@/src/features/booking/components/booking-ui";
import { cargoItemsSummary } from "@/src/domain/booking/booking-cargo";
import { customRequestEditChoices } from "@/src/features/booking/booking-review-edits";
import { Card, StatusBadge } from "@/src/shared/ui/nwc-ui";

import { useSubmitBooking } from "@/src/features/booking/hooks/use-submit-booking";
import { useSaveBookingDraft } from "@/src/features/booking/hooks/use-save-booking-draft";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

const requestLabels = {
  cargo: "Special cargo",
  business: "Business movement",
  other: "Other request",
} as const;
export default function CustomReviewScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);
  const { customDraft, updateCustomDraft } = useBookingDraft();
  const submission = useSubmitBooking();
  const issues = bookingIssues("custom", customDraft);
  const draftSave = useSaveBookingDraft();
  const saveDraft = async () => {
    if (await draftSave.save("custom", customDraft))
      router.replace("/bookings/drafts?saved=1" as Href);
  };
  const [requestEditOpen, setRequestEditOpen] = useState(false);
  const summary = {
    route: `${customDraft.pickup?.area || "Pickup"} → ${customDraft.destination?.area || "Destination"}`,
    request:
      customDraft.requestType && customDraft.requestType in requestLabels
        ? requestLabels[customDraft.requestType as keyof typeof requestLabels]
        : "Not selected",
    cargo: cargoItemsSummary(customDraft.cargoItems, "Not added"),
    details: customDraft.requestDetail?.trim() || "No extra details added",
  };
  const edit = (href: "/custom/route" | "/custom/details") =>
    router.push(href as Href);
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
    <BookingScreen
      activeStep="review"
      serviceLabel="Custom Request"
      progressSteps={[
        { id: "route", label: "Route" },
        { id: "details", label: "Details" },
        { id: "review", label: "Review" },
      ]}
      title="Review your request"
      detail="Check the route and request before we send it to our cargo team."
      continueLabel={
        submission.status === "submitting" ? "Submitting..." : "Submit request"
      }
      continueDisabled={issues.length > 0 || submission.status === "submitting"}
      onContinue={submit}
      secondaryLabel={
        draftSave.status === "saving" ? "Saving draft..." : "Save as draft"
      }
      onSecondary={saveDraft}
    >
      {issues.length ? <Text accessibilityRole="alert" style={styles.errorText}>{issues[0].message}</Text> : null}
      <Card style={styles.summaryCard}>
        <SummaryRow
          label="Route"
          value={summary.route}
          onEdit={() => edit("/custom/route")}
        />
        <SummaryRow
          label="Request"
          value={summary.request}
          onEdit={() => setRequestEditOpen(true)}
        />
        <SummaryRow
          label="Cargo"
          value={summary.cargo}
          onEdit={() => edit("/custom/details")}
        />
        {customDraft.cargoPhotos?.length ? (
          <SummaryRow
            label="Photos"
            value={`${customDraft.cargoPhotos.length} added`}
            onEdit={() => edit("/custom/details")}
          />
        ) : null}
        {customDraft.supportingDocument ? (
          <SummaryRow
            label="Supporting document"
            value={customDraft.supportingDocument.name}
            onEdit={() => edit("/custom/details")}
          />
        ) : null}
        <SummaryRow label="Contact" value={customDraft.contact ? `${customDraft.contact.name} · ${customDraft.contact.phone}` : "Not added"}
          onEdit={() => edit("/custom/details")} />
        <SummaryRow
          label="Details"
          value={summary.details}
          onEdit={() => edit("/custom/details")}
        />
      </Card>
      {submission.errorMessage ? (
        <Text style={styles.errorText}>{submission.errorMessage}</Text>
      ) : null}
      <BookingSection label="What happens next">
        <View style={styles.nextStep}>
          <StatusBadge
            label="Tailored quote"
            tone="info"
            icon="clock-time-four-outline"
          />
          <Text style={styles.nextTitle}>
            We will review the request first.
          </Text>
          <Text style={styles.nextDetail}>
            A Newworld Cargo team member will confirm availability, pricing, and
            the next step before any payment is requested.
          </Text>
        </View>
      </BookingSection>
      <View style={styles.note}>
        <Text style={styles.noteText}>
          By submitting, you confirm the route details are accurate and the
          request is suitable for cargo review.
        </Text>
      </View>
      <BookingQuickEditDrawer<"cargo" | "business" | "other">
        visible={requestEditOpen}
        overline="Request type"
        title="Change request type"
        detail="Update this short choice without leaving your review."
        value={
          (customDraft.requestType ?? "cargo") as "cargo" | "business" | "other"
        }
        choices={customRequestEditChoices}
        approveLabel="Update request"
        onDismiss={() => setRequestEditOpen(false)}
        onApprove={(requestType) => {
          updateCustomDraft({ requestType });
          setRequestEditOpen(false);
        }}
      />
    </BookingScreen>
  );
}
const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    summaryCard: { paddingVertical: 2 },
    nextStep: {
      borderRadius: 18,
      backgroundColor: nwcColors.surfaceRaised,
      padding: 16,
      gap: 9,
    },
    nextTitle: {
      color: nwcColors.foreground,
      fontSize: 15,
      lineHeight: 21,
      fontFamily: "Poppins_600SemiBold",
    },
    nextDetail: {
      color: nwcColors.info,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_500Medium",
    },
    errorText: {
      color: nwcColors.error,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_700Bold",
    },
    note: {
      borderRadius: 14,
      backgroundColor: nwcColors.surfaceRaised,
      padding: 14,
    },
    noteText: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_500Medium",
    },
  });
