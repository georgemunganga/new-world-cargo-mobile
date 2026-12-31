import { BookingConfirmation } from "@/src/features/booking/components/booking-confirmation";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function ImportConfirmationScreen() {
  const { resetImportDraft } = useBookingDraft();
  return (
    <BookingConfirmation
      service="import"
      icon="airplane-check"
      title="Import request received"
      detail="We will review your Air or Sea Freight request and share the next step in your shipment."
      onReset={resetImportDraft}
    />
  );
}
