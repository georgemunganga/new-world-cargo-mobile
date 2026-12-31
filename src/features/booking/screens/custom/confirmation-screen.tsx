import { BookingConfirmation } from "@/src/features/booking/components/booking-confirmation";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function CustomConfirmationScreen() {
  const { resetCustomDraft } = useBookingDraft();
  return (
    <BookingConfirmation
      service="custom"
      icon="check"
      title="Custom request received"
      detail="A Newworld Cargo team member will review your route and request, then share the right next step."
      onReset={resetCustomDraft}
    />
  );
}
