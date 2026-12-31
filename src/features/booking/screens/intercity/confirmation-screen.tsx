import { BookingConfirmation } from "@/src/features/booking/components/booking-confirmation";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function IntercityConfirmationScreen() {
  const { resetIntercityDraft } = useBookingDraft();
  return (
    <BookingConfirmation
      service="intercity"
      icon="truck-check-outline"
      title="Quote request received"
      detail="We will confirm the next available City-to-City movement and your shipment quote."
      onReset={resetIntercityDraft}
    />
  );
}
