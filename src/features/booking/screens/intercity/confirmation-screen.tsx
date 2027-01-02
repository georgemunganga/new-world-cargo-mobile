import { BookingConfirmation } from "@/src/features/booking/components/booking-confirmation";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function IntercityConfirmationScreen() {
  const { resetIntercityDraft } = useBookingDraft();
  return (
    <BookingConfirmation
      service="intercity"
      icon="truck-check-outline"
      title="Request received"
      detail="Check Current orders for updates. Wait for pickup or drop-off instructions before handing over the parcel."
      onReset={resetIntercityDraft}
    />
  );
}
