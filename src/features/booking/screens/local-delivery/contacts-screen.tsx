import { router, useLocalSearchParams, type Href } from "expo-router";
import { BookingScreen } from "@/src/features/booking/components/booking-ui";
import { LocalContactFields } from "@/src/features/booking/components/local-contact-fields";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";
import { bookingIssues } from "@/src/domain/booking/booking-validation";

export default function LocalDeliveryContactsScreen() {
  const { fromReview } = useLocalSearchParams<{ fromReview?: string }>();
  const { localDraft, setBookingStep } = useBookingDraft();
  return (
    <BookingScreen
      activeStep="contacts"
      title="Delivery contacts"
      detail=""
      continueLabel={fromReview === "1" ? "Back to review" : "Review delivery"}
      continueDisabled={bookingIssues("local", localDraft).some(
        (issue) => issue.section === "contacts",
      )}
      onContinue={() => {
        setBookingStep("review");
        if (fromReview === "1" && router.canGoBack()) router.back();
        else router.push("/local-delivery/review" as Href);
      }}
    >
      <LocalContactFields />
    </BookingScreen>
  );
}
