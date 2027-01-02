import { BookingConfirmation } from "@/src/features/booking/components/booking-confirmation";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function CustomConfirmationScreen() {
  const { resetCustomDraft } = useBookingDraft();
  return (
    <BookingConfirmation
      service="custom"
      icon="check"
      title="Custom request received"
      detail="Keep your reference to follow this request in Shipments. Pricing is pending review."
      onReset={resetCustomDraft}
    />
  );
}
